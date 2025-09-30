from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.account import Account
from app.models.audit import AuditLog
from app.api.v1 import api_bp
from app.auth.decorators import require_permission, audit_action
from decimal import Decimal
import uuid

@api_bp.route('/accounts', methods=['GET'])
@jwt_required()
@require_permission('read:accounts')
def get_accounts():
    """Get user accounts"""
    current_user_id = get_jwt_identity()
    
    accounts = Account.get_user_accounts(current_user_id)
    
    return jsonify({
        'accounts': [account.to_dict() for account in accounts]
    }), 200

@api_bp.route('/accounts', methods=['POST'])
@jwt_required()
@require_permission('write:accounts')
@audit_action('create', 'account')
def create_account():
    """Create a new account"""
    current_user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Validation
    required_fields = ['name', 'account_type']
    for field in required_fields:
        if not data.get(field):
            return jsonify({'message': f'{field} is required'}), 400
    
    # Validate account type
    if data['account_type'] not in Account.ACCOUNT_TYPES:
        return jsonify({'message': 'Invalid account type'}), 400
    
    # Validate currency
    currency = data.get('currency_code', 'EUR')
    if currency not in Account.SUPPORTED_CURRENCIES:
        return jsonify({'message': 'Unsupported currency'}), 400
    
    # Create account
    account = Account(
        user_id=current_user_id,
        name=data['name'].strip(),
        account_type=data['account_type'],
        currency_code=currency,
        balance=Decimal(str(data.get('initial_balance', 0)))
    )
    
    try:
        db.session.add(account)
        db.session.commit()
        
        return jsonify({
            'message': 'Account created successfully',
            'account': account.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Account creation failed', 'error': str(e)}), 500

@api_bp.route('/accounts/<account_id>', methods=['GET'])
@jwt_required()
@require_permission('read:accounts')
def get_account(account_id):
    """Get a specific account"""
    current_user_id = get_jwt_identity()
    
    account = Account.query.filter_by(id=account_id, user_id=current_user_id).first()
    if not account:
        return jsonify({'message': 'Account not found'}), 404
    
    return jsonify(account.to_dict_with_transactions()), 200

@api_bp.route('/accounts/<account_id>', methods=['PUT'])
@jwt_required()
@require_permission('write:accounts')
@audit_action('update', 'account')
def update_account(account_id):
    """Update an account"""
    current_user_id = get_jwt_identity()
    account = Account.query.filter_by(id=account_id, user_id=current_user_id).first()
    
    if not account:
        return jsonify({'message': 'Account not found'}), 404
    
    data = request.get_json()
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Update allowed fields
    if 'name' in data:
        account.name = data['name'].strip()
    if 'account_type' in data:
        if data['account_type'] in Account.ACCOUNT_TYPES:
            account.account_type = data['account_type']
        else:
            return jsonify({'message': 'Invalid account type'}), 400
    if 'currency_code' in data:
        if data['currency_code'] in Account.SUPPORTED_CURRENCIES:
            account.currency_code = data['currency_code']
        else:
            return jsonify({'message': 'Unsupported currency'}), 400
    
    try:
        db.session.commit()
        
        return jsonify({
            'message': 'Account updated successfully',
            'account': account.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Account update failed', 'error': str(e)}), 500

@api_bp.route('/accounts/<account_id>', methods=['DELETE'])
@jwt_required()
@require_permission('write:accounts')
@audit_action('delete', 'account')
def delete_account(account_id):
    """Delete an account"""
    current_user_id = get_jwt_identity()
    account = Account.query.filter_by(id=account_id, user_id=current_user_id).first()
    
    if not account:
        return jsonify({'message': 'Account not found'}), 404
    
    # Check if account has transactions
    if account.transactions.count() > 0:
        return jsonify({'message': 'Cannot delete account with existing transactions'}), 400
    
    try:
        db.session.delete(account)
        db.session.commit()
        
        return jsonify({'message': 'Account deleted successfully'}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Account deletion failed', 'error': str(e)}), 500
