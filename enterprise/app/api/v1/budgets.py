from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.budget import Budget
from app.models.transaction import Category
from app.models.audit import AuditLog
from app.api.v1 import api_bp
from app.auth.decorators import require_permission, audit_action
from datetime import datetime, date
from decimal import Decimal

@api_bp.route('/budgets', methods=['GET'])
@jwt_required()
@require_permission('read:budgets')
def get_budgets():
    """Get user budgets"""
    current_user_id = get_jwt_identity()
    
    # Filter by status if provided
    status = request.args.get('status')
    
    if status == 'active':
        budgets = Budget.get_active_budgets(current_user_id)
    elif status == 'overdue':
        budgets = Budget.get_overdue_budgets(current_user_id)
    elif status == 'warning':
        budgets = Budget.get_warning_budgets(current_user_id)
    else:
        budgets = Budget.query.filter_by(user_id=current_user_id).all()
    
    return jsonify({
        'budgets': [budget.to_dict_with_progress() for budget in budgets]
    }), 200

@api_bp.route('/budgets', methods=['POST'])
@jwt_required()
@require_permission('write:budgets')
@audit_action('create', 'budget')
def create_budget():
    """Create a new budget"""
    current_user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Validation
    required_fields = ['name', 'amount', 'budget_type', 'period_start', 'period_end']
    for field in required_fields:
        if not data.get(field):
            return jsonify({'message': f'{field} is required'}), 400
    
    # Validate budget type
    if data['budget_type'] not in Budget.BUDGET_TYPES:
        return jsonify({'message': 'Invalid budget type'}), 400
    
    # Validate dates
    try:
        start_date = datetime.strptime(data['period_start'], '%Y-%m-%d').date()
        end_date = datetime.strptime(data['period_end'], '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'message': 'Invalid date format. Use YYYY-MM-DD'}), 400
    
    if start_date >= end_date:
        return jsonify({'message': 'End date must be after start date'}), 400
    
    # Validate category if provided
    category = None
    if data.get('category_id'):
        category = Category.query.filter_by(id=data['category_id'], user_id=current_user_id).first()
        if not category:
            return jsonify({'message': 'Category not found'}), 404
    
    # Create budget
    budget = Budget(
        user_id=current_user_id,
        category_id=data.get('category_id'),
        name=data['name'].strip(),
        amount=Decimal(str(data['amount'])),
        currency_code=data.get('currency_code', 'EUR'),
        budget_type=data['budget_type'],
        period_start=start_date,
        period_end=end_date,
        alert_threshold=Decimal(str(data.get('alert_threshold', 80)))
    )
    
    try:
        db.session.add(budget)
        db.session.commit()
        
        return jsonify({
            'message': 'Budget created successfully',
            'budget': budget.to_dict_with_progress()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Budget creation failed', 'error': str(e)}), 500

@api_bp.route('/budgets/<budget_id>', methods=['GET'])
@jwt_required()
@require_permission('read:budgets')
def get_budget(budget_id):
    """Get a specific budget"""
    current_user_id = get_jwt_identity()
    
    budget = Budget.query.filter_by(id=budget_id, user_id=current_user_id).first()
    if not budget:
        return jsonify({'message': 'Budget not found'}), 404
    
    return jsonify(budget.to_dict_with_progress()), 200

@api_bp.route('/budgets/<budget_id>', methods=['PUT'])
@jwt_required()
@require_permission('write:budgets')
@audit_action('update', 'budget')
def update_budget(budget_id):
    """Update a budget"""
    current_user_id = get_jwt_identity()
    budget = Budget.query.filter_by(id=budget_id, user_id=current_user_id).first()
    
    if not budget:
        return jsonify({'message': 'Budget not found'}), 404
    
    data = request.get_json()
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Update allowed fields
    if 'name' in data:
        budget.name = data['name'].strip()
    if 'amount' in data:
        budget.amount = Decimal(str(data['amount']))
    if 'alert_threshold' in data:
        budget.alert_threshold = Decimal(str(data['alert_threshold']))
    if 'is_active' in data:
        budget.is_active = data['is_active']
    
    try:
        db.session.commit()
        
        return jsonify({
            'message': 'Budget updated successfully',
            'budget': budget.to_dict_with_progress()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Budget update failed', 'error': str(e)}), 500

@api_bp.route('/budgets/<budget_id>', methods=['DELETE'])
@jwt_required()
@require_permission('write:budgets')
@audit_action('delete', 'budget')
def delete_budget(budget_id):
    """Delete a budget"""
    current_user_id = get_jwt_identity()
    budget = Budget.query.filter_by(id=budget_id, user_id=current_user_id).first()
    
    if not budget:
        return jsonify({'message': 'Budget not found'}), 404
    
    try:
        db.session.delete(budget)
        db.session.commit()
        
        return jsonify({'message': 'Budget deleted successfully'}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Budget deletion failed', 'error': str(e)}), 500

@api_bp.route('/budgets/alerts', methods=['GET'])
@jwt_required()
@require_permission('read:budgets')
def get_budget_alerts():
    """Get budget alerts (overdue and warning budgets)"""
    current_user_id = get_jwt_identity()
    
    overdue_budgets = Budget.get_overdue_budgets(current_user_id)
    warning_budgets = Budget.get_warning_budgets(current_user_id)
    
    return jsonify({
        'overdue_budgets': [budget.to_dict_with_progress() for budget in overdue_budgets],
        'warning_budgets': [budget.to_dict_with_progress() for budget in warning_budgets],
        'total_overdue': len(overdue_budgets),
        'total_warnings': len(warning_budgets)
    }), 200
