from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models.transaction import Category
from app.api.v1 import api_bp
from app.auth.decorators import require_permission, audit_action

@api_bp.route('/categories', methods=['GET'])
@jwt_required()
@require_permission('read:transactions')
def get_categories():
    """Get all available categories (system and user-specific)"""
    current_user_id = get_jwt_identity()
    
    # Get system categories (user_id is None)
    system_categories = Category.query.filter_by(user_id=None).all()
    
    # Get user-specific categories
    user_categories = Category.query.filter_by(user_id=current_user_id).all()
    
    # Combine all categories
    all_categories = system_categories + user_categories
    
    return jsonify({
        'categories': [category.to_dict() for category in all_categories]
    }), 200

@api_bp.route('/categories', methods=['POST'])
@jwt_required()
@require_permission('write:transactions')
@audit_action('create', 'category')
def create_category():
    """Create a new user-specific category"""
    current_user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data:
        return jsonify({"message": "Invalid data"}), 400
    
    name = data.get('name')
    category_type = data.get('category_type')
    
    if not name or not category_type:
        return jsonify({"message": "Name and category_type are required"}), 400
    
    # Check if category already exists for this user
    existing = Category.query.filter_by(
        user_id=current_user_id, 
        name=name
    ).first()
    
    if existing:
        return jsonify({"message": "Category already exists"}), 409
    
    try:
        category = Category(
            user_id=current_user_id,
            name=name,
            category_type=category_type,
            color=data.get('color'),
            icon=data.get('icon')
        )
        
        db.session.add(category)
        db.session.commit()
        
        return jsonify({
            'message': 'Category created successfully',
            'category': category.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Category creation failed', 'error': str(e)}), 500

@api_bp.route('/categories/<category_id>', methods=['PUT'])
@jwt_required()
@require_permission('write:transactions')
@audit_action('update', 'category')
def update_category(category_id):
    """Update a user-specific category"""
    current_user_id = get_jwt_identity()
    category = Category.query.filter_by(
        id=category_id, 
        user_id=current_user_id
    ).first()
    
    if not category:
        return jsonify({"message": "Category not found"}), 404
    
    data = request.get_json()
    if not data:
        return jsonify({"message": "Invalid data"}), 400
    
    try:
        if 'name' in data:
            category.name = data['name']
        if 'category_type' in data:
            category.category_type = data['category_type']
        if 'color' in data:
            category.color = data['color']
        if 'icon' in data:
            category.icon = data['icon']
        
        db.session.commit()
        
        return jsonify({
            'message': 'Category updated successfully',
            'category': category.to_dict()
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Category update failed', 'error': str(e)}), 500

@api_bp.route('/categories/<category_id>', methods=['DELETE'])
@jwt_required()
@require_permission('write:transactions')
@audit_action('delete', 'category')
def delete_category(category_id):
    """Delete a user-specific category"""
    current_user_id = get_jwt_identity()
    category = Category.query.filter_by(
        id=category_id, 
        user_id=current_user_id
    ).first()
    
    if not category:
        return jsonify({"message": "Category not found"}), 404
    
    try:
        db.session.delete(category)
        db.session.commit()
        
        return jsonify({
            'message': 'Category deleted successfully'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Category deletion failed', 'error': str(e)}), 500
