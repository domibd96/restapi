from flask import request, jsonify
from flask_jwt_extended import (
    jwt_required, create_access_token, create_refresh_token,
    get_jwt_identity, get_jwt
)
from app import db
from app.models.user import User, Role, UserRole
from app.models.audit import AuditLog
from app.auth import auth_bp
from app.auth.decorators import audit_action
import re

# Default roles and permissions
DEFAULT_ROLES = {
    'user': {
        'description': 'Basic user with standard permissions',
        'permissions': [
            'read:profile', 'write:profile',
            'read:accounts', 'write:accounts',
            'read:transactions', 'write:transactions',
            'read:budgets', 'write:budgets',
            'read:goals', 'write:goals',
            'read:analytics'
        ]
    },
    'premium': {
        'description': 'Premium user with advanced features',
        'permissions': [
            'read:profile', 'write:profile',
            'read:accounts', 'write:accounts',
            'read:transactions', 'write:transactions',
            'read:budgets', 'write:budgets',
            'read:goals', 'write:goals',
            'read:analytics', 'read:reports'
        ]
    },
    'admin': {
        'description': 'Administrator with full access',
        'permissions': [
            'read:profile', 'write:profile',
            'read:accounts', 'write:accounts',
            'read:transactions', 'write:transactions', 'delete:transactions',
            'read:budgets', 'write:budgets',
            'read:goals', 'write:goals',
            'read:analytics', 'read:reports',
            'admin:users', 'admin:system'
        ]
    }
}

def create_default_roles():
    """Create default roles if they don't exist"""
    for role_name, role_data in DEFAULT_ROLES.items():
        existing_role = Role.query.filter_by(name=role_name).first()
        if not existing_role:
            role = Role(
                name=role_name,
                description=role_data['description'],
                permissions=role_data['permissions']
            )
            db.session.add(role)
        else:
            # UPDATE existing role with new permissions
            existing_role.permissions = role_data['permissions']
            existing_role.description = role_data['description']
    db.session.commit()

@auth_bp.route('/register', methods=['POST'])
def register():
    """Register a new user"""
    data = request.get_json()
    
    # Validation
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    required_fields = ['email', 'password', 'first_name', 'last_name']
    for field in required_fields:
        if not data.get(field):
            return jsonify({'message': f'{field} is required'}), 400
    
    # Email validation
    email = data['email'].lower().strip()
    email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(email_pattern, email):
        return jsonify({'message': 'Invalid email format'}), 400
    
    # Password validation
    password = data['password']
    if len(password) < 8:
        return jsonify({'message': 'Password must be at least 8 characters long'}), 400
    
    # Check if user already exists
    if User.query.filter_by(email=email).first():
        return jsonify({'message': 'User already exists'}), 409
    
    # Create user
    user = User(
        email=email,
        first_name=data['first_name'].strip(),
        last_name=data['last_name'].strip(),
        phone=data.get('phone', '').strip(),
        date_of_birth=data.get('date_of_birth')
    )
    user.set_password(password)
    
    try:
        db.session.add(user)
        db.session.flush()  # Get the user ID
        
        # Create default roles if they don't exist
        create_default_roles()
        
        # Assign default user role
        user_role = Role.query.filter_by(name='user').first()
        if user_role:
            user_role_assignment = UserRole(user_id=user.id, role_id=user_role.id)
            db.session.add(user_role_assignment)
        
        db.session.commit()
        
        # Create access tokens
        access_token = create_access_token(identity=user.id)
        refresh_token = create_refresh_token(identity=user.id)
        
        # Log registration
        try:
            AuditLog.log_action(
                user_id=user.id,
                action='register',
                resource_type='user',
                resource_id=user.id,
                new_values=user.to_dict(),
                ip_address=request.environ.get('HTTP_X_FORWARDED_FOR', request.environ.get('REMOTE_ADDR')),
                user_agent=request.headers.get('User-Agent')
            )
        except Exception as e:
            print(f"Audit logging failed: {e}")
        
        return jsonify({
            'message': 'User registered successfully',
            'access_token': access_token,
            'refresh_token': refresh_token,
            'user': user.to_dict()
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Registration failed', 'error': str(e)}), 500

@auth_bp.route('/login', methods=['POST'])
@audit_action('login', 'user')
def login():
    """Login user"""
    data = request.get_json()
    
    if not data or not data.get('email') or not data.get('password'):
        return jsonify({'message': 'Email and password required'}), 400
    
    email = data['email'].lower().strip()
    password = data['password']
    
    user = User.query.filter_by(email=email).first()
    
    if user and user.check_password(password):
        if not user.is_active:
            return jsonify({'message': 'Account is deactivated'}), 403
        
        # Create access tokens
        access_token = create_access_token(identity=user.id)
        refresh_token = create_refresh_token(identity=user.id)
        
        # Log login
        AuditLog.log_action(
            user_id=user.id,
            action='login',
            resource_type='user',
            resource_id=user.id,
            ip_address=request.environ.get('HTTP_X_FORWARDED_FOR', request.environ.get('REMOTE_ADDR')),
            user_agent=request.headers.get('User-Agent')
        )
        
        return jsonify({
            'message': 'Login successful',
            'access_token': access_token,
            'refresh_token': refresh_token,
            'user': user.to_dict()
        }), 200
    else:
        return jsonify({'message': 'Invalid credentials'}), 401

@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    """Refresh access token"""
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)
    
    if not user or not user.is_active:
        return jsonify({'message': 'User not found or inactive'}), 404
    
    new_access_token = create_access_token(identity=current_user_id)
    
    return jsonify({
        'access_token': new_access_token
    }), 200

@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
@audit_action('logout', 'user')
def logout():
    """Logout user"""
    current_user_id = get_jwt_identity()
    
    # Log logout
    AuditLog.log_action(
        user_id=current_user_id,
        action='logout',
        resource_type='user',
        resource_id=current_user_id,
        ip_address=request.environ.get('HTTP_X_FORWARDED_FOR', request.environ.get('REMOTE_ADDR')),
        user_agent=request.headers.get('User-Agent')
    )
    
    return jsonify({'message': 'Logout successful'}), 200

@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_user():
    """Get current user information"""
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)
    
    if not user:
        return jsonify({'message': 'User not found'}), 404
    
    return jsonify(user.to_dict()), 200

@auth_bp.route('/me', methods=['PUT'])
@jwt_required()
@audit_action('update', 'user')
def update_current_user():
    """Update current user information"""
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)
    
    if not user:
        return jsonify({'message': 'User not found'}), 404
    
    data = request.get_json()
    if not data:
        return jsonify({'message': 'No data provided'}), 400
    
    # Store old values for audit
    old_values = user.to_dict()
    
    # Update allowed fields
    allowed_fields = ['first_name', 'last_name', 'phone', 'date_of_birth']
    for field in allowed_fields:
        if field in data:
            setattr(user, field, data[field])
    
    try:
        db.session.commit()
        return jsonify({
            'message': 'User updated successfully',
            'user': user.to_dict()
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Update failed', 'error': str(e)}), 500

@auth_bp.route('/change-password', methods=['POST'])
@jwt_required()
@audit_action('password_change', 'user')
def change_password():
    """Change user password"""
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)
    
    if not user:
        return jsonify({'message': 'User not found'}), 404
    
    data = request.get_json()
    if not data or not data.get('current_password') or not data.get('new_password'):
        return jsonify({'message': 'Current and new password required'}), 400
    
    # Verify current password
    if not user.check_password(data['current_password']):
        return jsonify({'message': 'Current password is incorrect'}), 401
    
    # Validate new password
    new_password = data['new_password']
    if len(new_password) < 8:
        return jsonify({'message': 'New password must be at least 8 characters long'}), 400
    
    # Set new password
    user.set_password(new_password)
    
    try:
        db.session.commit()
        return jsonify({'message': 'Password changed successfully'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'message': 'Password change failed', 'error': str(e)}), 500
