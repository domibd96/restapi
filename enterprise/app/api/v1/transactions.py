from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.transaction import Transaction, Category
from app.models.account import Account
from app.models.audit import AuditLog
from app.api.v1 import api_bp
from app.auth.decorators import require_permission, audit_action
from datetime import datetime, date
from decimal import Decimal
import uuid

@api_bp.route('/transactions', methods=['GET'])
@jwt_required()
@require_permission('read:transactions')
def get_transactions():
    """Get user transactions with pagination and filtering"""
    current_user_id = get_jwt_identity()
    
    # Pagination
    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('limit', 50, type=int), 100)
    
    # Filtering
    category_id = request.args.get('category_id')
    account_id = request.args.get('account_id')
    transaction_type = request.args.get('type')
    start_date = request.args.get('date_from')
    end_date = request.args.get('date_to')
    amount_min = request.args.get('amount_min', type=float)
    amount_max = request.args.get('amount_max', type=float)
    search = request.args.get('search')
    
    # Build query
    query = Transaction.query.filter_by(user_id=current_user_id)
    
    if category_id:
        query = query.filter_by(category_id=category_id)
    if account_id:
        query = query.filter_by(account_id=account_id)
    if transaction_type:
        query = query.filter_by(transaction_type=transaction_type)
    if start_date:
        query = query.filter(Transaction.transaction_date >= datetime.strptime(start_date, '%Y-%m-%d').date())
    if end_date:
        query = query.filter(Transaction.transaction_date <= datetime.strptime(end_date, '%Y-%m-%d').date())
    if amount_min is not None:
        query = query.filter(Transaction.amount >= Decimal(str(amount_min)))
    if amount_max is not None:
        query = query.filter(Transaction.amount <= Decimal(str(amount_max)))
    if search:
        query = query.filter(Transaction.description.ilike(f'%{search}%'))
    
    # Sorting
    sort_by = request.args.get('sort', 'transaction_date')
    order = request.args.get('order', 'desc')
    
    if order == 'desc':
        query = query.order_by(getattr(Transaction, sort_by).desc())
    else:
        query = query.order_by(getattr(Transaction, sort_by).asc())
    
    # Paginate
    paginated_transactions = query.paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    return jsonify({
        'transactions': [t.to_dict() for t in paginated_transactions.items],
        'pagination': {
            'page': page,
            'per_page': per_page,
            'total': paginated_transactions.total,
            'pages': paginated_transactions.pages,
            'has_next': paginated_transactions.has_next,
            'has_prev': paginated_transactions.has_prev
        }
    }), 200

@api_bp.route('/transactions', methods=['POST'])
@jwt_required()
@require_permission('write:transactions')
@audit_action('create', 'transaction')
def create_transaction():
    """Create a new transaction"""
    current_user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Validation
    required_fields = ['amount', 'transaction_type', 'transaction_date', 'account_id']
    for field in required_fields:
        if not data.get(field):
            return jsonify({'message': f'{field} is required'}), 400
    
    # Validate account belongs to user
    account = Account.query.filter_by(id=data['account_id'], user_id=current_user_id).first()
    if not account:
        return jsonify({'message': 'Account not found'}), 404
    
    # Validate category if provided
    category = None
    if data.get('category_id'):
        # Check both user-specific and system categories
        category = Category.query.filter(
            (Category.id == data['category_id']) & 
            ((Category.user_id == current_user_id) | (Category.user_id.is_(None)))
        ).first()
        if not category:
            return jsonify({'message': 'Category not found'}), 404
    
    # Validate transfer account if transfer transaction
    transfer_account = None
    if data['transaction_type'] == 'transfer' and data.get('transfer_to_account_id'):
        transfer_account = Account.query.filter_by(
            id=data['transfer_to_account_id'], 
            user_id=current_user_id
        ).first()
        if not transfer_account:
            return jsonify({'message': 'Transfer account not found'}), 404
    
    # Create transaction
    transaction = Transaction(
        user_id=current_user_id,
        account_id=data['account_id'],
        category_id=data.get('category_id'),
        amount=Decimal(str(data['amount'])),
        currency_code=data.get('currency_code', account.currency_code),
        description=data.get('description'),
        transaction_type=data['transaction_type'],
        transaction_date=datetime.strptime(data['transaction_date'], '%Y-%m-%d').date(),
        transfer_to_account_id=data.get('transfer_to_account_id'),
        transfer_exchange_rate=Decimal(str(data['transfer_exchange_rate'])) if data.get('transfer_exchange_rate') else None,
        tags=data.get('tags', []),
        is_recurring=data.get('is_recurring', False),
        recurring_pattern=data.get('recurring_pattern')
    )
    
    try:
        db.session.add(transaction)
        db.session.flush()  # Get transaction ID
        
        # Process transaction (update account balances)
        transaction.process_transaction()
        
        db.session.commit()
        
        return jsonify({
            'message': 'Transaction created successfully',
            'transaction': transaction.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Transaction creation failed', 'error': str(e)}), 500

@api_bp.route('/transactions/<transaction_id>', methods=['GET'])
@jwt_required()
@require_permission('read:transactions')
def get_transaction(transaction_id):
    """Get a specific transaction"""
    current_user_id = get_jwt_identity()
    
    transaction = Transaction.query.filter_by(id=transaction_id, user_id=current_user_id).first()
    if not transaction:
        return jsonify({'message': 'Transaction not found'}), 404
    
    return jsonify(transaction.to_dict()), 200

@api_bp.route('/transactions/<transaction_id>', methods=['PUT'])
@jwt_required()
@require_permission('write:transactions')
@audit_action('update', 'transaction')
def update_transaction(transaction_id):
    """Update a transaction"""
    current_user_id = get_jwt_identity()
    transaction = Transaction.query.filter_by(id=transaction_id, user_id=current_user_id).first()
    
    if not transaction:
        return jsonify({'message': 'Transaction not found'}), 404
    
    data = request.get_json()
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Store old values for audit
    old_values = transaction.to_dict()
    
    # Reverse the original transaction
    transaction.reverse_transaction()
    
    # Update fields
    if 'amount' in data:
        transaction.amount = Decimal(str(data['amount']))
    if 'description' in data:
        transaction.description = data['description']
    if 'transaction_type' in data:
        transaction.transaction_type = data['transaction_type']
    if 'transaction_date' in data:
        transaction.transaction_date = datetime.strptime(data['transaction_date'], '%Y-%m-%d').date()
    if 'category_id' in data:
        transaction.category_id = data['category_id']
    if 'tags' in data:
        transaction.tags = data['tags']
    
    try:
        # Process the updated transaction
        transaction.process_transaction()
        db.session.commit()
        
        return jsonify({
            'message': 'Transaction updated successfully',
            'transaction': transaction.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Transaction update failed', 'error': str(e)}), 500

@api_bp.route('/transactions/<transaction_id>', methods=['DELETE'])
@jwt_required()
@require_permission('delete:transactions')
@audit_action('delete', 'transaction')
def delete_transaction(transaction_id):
    """Delete a transaction"""
    current_user_id = get_jwt_identity()
    transaction = Transaction.query.filter_by(id=transaction_id, user_id=current_user_id).first()
    
    if not transaction:
        return jsonify({'message': 'Transaction not found'}), 404
    
    # Store transaction data for audit
    transaction_data = transaction.to_dict()
    
    try:
        # Reverse the transaction
        transaction.reverse_transaction()
        
        # Delete the transaction
        db.session.delete(transaction)
        db.session.commit()
        
        return jsonify({'message': 'Transaction deleted successfully'}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Transaction deletion failed', 'error': str(e)}), 500

@api_bp.route('/transactions/search', methods=['GET'])
@jwt_required()
@require_permission('read:transactions')
def search_transactions():
    """Search transactions by description"""
    current_user_id = get_jwt_identity()
    search_term = request.args.get('q')
    
    if not search_term:
        return jsonify({'message': 'Search term required'}), 400
    
    transactions = Transaction.search_transactions(current_user_id, search_term)
    
    return jsonify({
        'transactions': [t.to_dict() for t in transactions],
        'search_term': search_term,
        'count': len(transactions)
    }), 200

@api_bp.route('/transactions/bulk-import', methods=['POST'])
@jwt_required()
@require_permission('write:transactions')
@audit_action('create', 'transaction')
def bulk_import_transactions():
    """Import multiple transactions"""
    current_user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data or 'transactions' not in data:
        return jsonify({'message': 'Transactions data required'}), 400
    
    transactions_data = data['transactions']
    created_transactions = []
    errors = []
    
    for i, transaction_data in enumerate(transactions_data):
        try:
            # Validate required fields
            required_fields = ['amount', 'transaction_type', 'transaction_date', 'account_id']
            for field in required_fields:
                if not transaction_data.get(field):
                    errors.append(f'Transaction {i+1}: {field} is required')
                    continue
            
            # Validate account
            account = Account.query.filter_by(id=transaction_data['account_id'], user_id=current_user_id).first()
            if not account:
                errors.append(f'Transaction {i+1}: Account not found')
                continue
            
            # Create transaction
            transaction = Transaction(
                user_id=current_user_id,
                account_id=transaction_data['account_id'],
                category_id=transaction_data.get('category_id'),
                amount=Decimal(str(transaction_data['amount'])),
                currency_code=transaction_data.get('currency_code', account.currency_code),
                description=transaction_data.get('description'),
                transaction_type=transaction_data['transaction_type'],
                transaction_date=datetime.strptime(transaction_data['transaction_date'], '%Y-%m-%d').date(),
                tags=transaction_data.get('tags', [])
            )
            
            db.session.add(transaction)
            transaction.process_transaction()
            created_transactions.append(transaction.to_dict())
            
        except Exception as e:
            errors.append(f'Transaction {i+1}: {str(e)}')
    
    try:
        db.session.commit()
        
        return jsonify({
            'message': f'Imported {len(created_transactions)} transactions successfully',
            'created_transactions': created_transactions,
            'errors': errors,
            'total_processed': len(transactions_data),
            'successful': len(created_transactions),
            'failed': len(errors)
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Bulk import failed', 'error': str(e)}), 500
