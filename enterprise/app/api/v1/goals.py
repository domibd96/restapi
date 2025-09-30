from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.goal import FinancialGoal
from app.models.audit import AuditLog
from app.api.v1 import api_bp
from app.auth.decorators import require_permission, audit_action
from datetime import datetime, date
from decimal import Decimal

@api_bp.route('/goals', methods=['GET'])
@jwt_required()
@require_permission('read:goals')
def get_goals():
    """Get user financial goals"""
    current_user_id = get_jwt_identity()
    
    # Filter by goal type and status
    goal_type = request.args.get('type')
    status = request.args.get('status')
    
    goals = FinancialGoal.get_user_goals(current_user_id, goal_type, status)
    
    return jsonify({
        'goals': [goal.to_dict_with_progress() for goal in goals]
    }), 200

@api_bp.route('/goals', methods=['POST'])
@jwt_required()
@require_permission('write:goals')
@audit_action('create', 'goal')
def create_goal():
    """Create a new financial goal"""
    current_user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Validation
    required_fields = ['title', 'target_amount', 'goal_type']
    for field in required_fields:
        if not data.get(field):
            return jsonify({'message': f'{field} is required'}), 400
    
    # Validate goal type
    if data['goal_type'] not in FinancialGoal.GOAL_TYPES:
        return jsonify({'message': 'Invalid goal type'}), 400
    
    # Validate target date if provided
    target_date = None
    if data.get('target_date'):
        try:
            target_date = datetime.strptime(data['target_date'], '%Y-%m-%d').date()
            if target_date <= date.today():
                return jsonify({'message': 'Target date must be in the future'}), 400
        except ValueError:
            return jsonify({'message': 'Invalid date format. Use YYYY-MM-DD'}), 400
    
    # Create goal
    goal = FinancialGoal(
        user_id=current_user_id,
        title=data['title'].strip(),
        description=data.get('description', '').strip(),
        target_amount=Decimal(str(data['target_amount'])),
        current_amount=Decimal(str(data.get('current_amount', 0))),
        currency_code=data.get('currency_code', 'EUR'),
        target_date=target_date,
        goal_type=data['goal_type']
    )
    
    try:
        db.session.add(goal)
        db.session.commit()
        
        return jsonify({
            'message': 'Goal created successfully',
            'goal': goal.to_dict_with_progress()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Goal creation failed', 'error': str(e)}), 500

@api_bp.route('/goals/<goal_id>', methods=['GET'])
@jwt_required()
@require_permission('read:goals')
def get_goal(goal_id):
    """Get a specific financial goal"""
    current_user_id = get_jwt_identity()
    
    goal = FinancialGoal.query.filter_by(id=goal_id, user_id=current_user_id).first()
    if not goal:
        return jsonify({'message': 'Goal not found'}), 404
    
    return jsonify(goal.to_dict_with_progress()), 200

@api_bp.route('/goals/<goal_id>', methods=['PUT'])
@jwt_required()
@require_permission('write:goals')
@audit_action('update', 'goal')
def update_goal(goal_id):
    """Update a financial goal"""
    current_user_id = get_jwt_identity()
    goal = FinancialGoal.query.filter_by(id=goal_id, user_id=current_user_id).first()
    
    if not goal:
        return jsonify({'message': 'Goal not found'}), 404
    
    data = request.get_json()
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Update allowed fields
    if 'title' in data:
        goal.title = data['title'].strip()
    if 'description' in data:
        goal.description = data['description'].strip()
    if 'target_amount' in data:
        goal.target_amount = Decimal(str(data['target_amount']))
    if 'current_amount' in data:
        goal.current_amount = Decimal(str(data['current_amount']))
    if 'target_date' in data:
        if data['target_date']:
            try:
                goal.target_date = datetime.strptime(data['target_date'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({'message': 'Invalid date format. Use YYYY-MM-DD'}), 400
        else:
            goal.target_date = None
    if 'goal_type' in data:
        if data['goal_type'] in FinancialGoal.GOAL_TYPES:
            goal.goal_type = data['goal_type']
        else:
            return jsonify({'message': 'Invalid goal type'}), 400
    
    try:
        db.session.commit()
        
        return jsonify({
            'message': 'Goal updated successfully',
            'goal': goal.to_dict_with_progress()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Goal update failed', 'error': str(e)}), 500

@api_bp.route('/goals/<goal_id>', methods=['DELETE'])
@jwt_required()
@require_permission('write:goals')
@audit_action('delete', 'goal')
def delete_goal(goal_id):
    """Delete a financial goal"""
    current_user_id = get_jwt_identity()
    goal = FinancialGoal.query.filter_by(id=goal_id, user_id=current_user_id).first()
    
    if not goal:
        return jsonify({'message': 'Goal not found'}), 404
    
    try:
        db.session.delete(goal)
        db.session.commit()
        
        return jsonify({'message': 'Goal deleted successfully'}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Goal deletion failed', 'error': str(e)}), 500

@api_bp.route('/goals/<goal_id>/progress', methods=['POST'])
@jwt_required()
@require_permission('write:goals')
@audit_action('update', 'goal')
def update_goal_progress(goal_id):
    """Update goal progress"""
    current_user_id = get_jwt_identity()
    goal = FinancialGoal.query.filter_by(id=goal_id, user_id=current_user_id).first()
    
    if not goal:
        return jsonify({'message': 'Goal not found'}), 404
    
    data = request.get_json()
    if not data or 'amount' not in data:
        return jsonify({'message': 'Amount is required'}), 400
    
    try:
        amount = Decimal(str(data['amount']))
        goal.update_progress(amount)
        
        db.session.commit()
        
        return jsonify({
            'message': 'Goal progress updated successfully',
            'goal': goal.to_dict_with_progress()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Progress update failed', 'error': str(e)}), 500

@api_bp.route('/goals/<goal_id>/reset', methods=['POST'])
@jwt_required()
@require_permission('write:goals')
@audit_action('update', 'goal')
def reset_goal(goal_id):
    """Reset goal progress"""
    current_user_id = get_jwt_identity()
    goal = FinancialGoal.query.filter_by(id=goal_id, user_id=current_user_id).first()
    
    if not goal:
        return jsonify({'message': 'Goal not found'}), 404
    
    try:
        goal.reset_goal()
        db.session.commit()
        
        return jsonify({
            'message': 'Goal reset successfully',
            'goal': goal.to_dict_with_progress()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Goal reset failed', 'error': str(e)}), 500

@api_bp.route('/goals/achieved', methods=['GET'])
@jwt_required()
@require_permission('read:goals')
def get_achieved_goals():
    """Get all achieved goals"""
    current_user_id = get_jwt_identity()
    
    achieved_goals = FinancialGoal.get_achieved_goals(current_user_id)
    
    return jsonify({
        'achieved_goals': [goal.to_dict_with_progress() for goal in achieved_goals]
    }), 200

@api_bp.route('/goals/overdue', methods=['GET'])
@jwt_required()
@require_permission('read:goals')
def get_overdue_goals():
    """Get overdue goals"""
    current_user_id = get_jwt_identity()
    
    overdue_goals = FinancialGoal.get_overdue_goals(current_user_id)
    
    return jsonify({
        'overdue_goals': [goal.to_dict_with_progress() for goal in overdue_goals]
    }), 200
