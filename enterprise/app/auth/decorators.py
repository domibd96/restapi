from functools import wraps
from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.user import User, Role
from app.models.audit import AuditLog

def require_permission(permission):
    """Decorator to require specific permission"""
    def decorator(f):
        @wraps(f)
        @jwt_required()
        def decorated_function(*args, **kwargs):
            current_user_id = get_jwt_identity()
            user = User.query.get(current_user_id)
            
            if not user:
                return jsonify({'message': 'User not found'}), 404
            
            if not user.has_permission(permission):
                return jsonify({'message': 'Insufficient permissions'}), 403
            
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def require_role(role_name):
    """Decorator to require specific role"""
    def decorator(f):
        @wraps(f)
        @jwt_required()
        def decorated_function(*args, **kwargs):
            current_user_id = get_jwt_identity()
            user = User.query.get(current_user_id)
            
            if not user:
                return jsonify({'message': 'User not found'}), 404
            
            if not user.has_role(role_name):
                return jsonify({'message': 'Insufficient role'}), 403
            
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def audit_action(action, resource_type):
    """Decorator to automatically log actions"""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            current_user_id = None
            
            # Try to get user ID from JWT, but don't fail if no token exists
            try:
                current_user_id = get_jwt_identity()
            except RuntimeError:
                # No JWT token available (e.g., during registration)
                current_user_id = None
            
            # Get request information
            ip_address = request.environ.get('HTTP_X_FORWARDED_FOR', request.environ.get('REMOTE_ADDR'))
            user_agent = request.headers.get('User-Agent')
            
            # Execute the original function
            result = f(*args, **kwargs)
            
            # Log the action if successful (status code < 400)
            if isinstance(result, tuple) and len(result) >= 2:
                status_code = result[1]
                if status_code < 400:
                    resource_id = kwargs.get('id') or request.view_args.get('id')
                    
                    # For registration, try to get user_id from the response
                    if action == 'register' and current_user_id is None:
                        try:
                            if hasattr(result[0], 'json'):
                                response_data = result[0].json()
                                if 'user' in response_data and 'id' in response_data['user']:
                                    current_user_id = response_data['user']['id']
                        except:
                            pass
                    
                    AuditLog.log_action(
                        user_id=current_user_id,
                        action=action,
                        resource_type=resource_type,
                        resource_id=resource_id,
                        new_values=request.get_json() if request.is_json else None,
                        ip_address=ip_address,
                        user_agent=user_agent
                    )
            
            return result
        return decorated_function
    return decorator

def get_current_user():
    """Get current authenticated user"""
    @jwt_required()
    def _get_user():
        current_user_id = get_jwt_identity()
        return User.query.get(current_user_id)
    return _get_user()

def is_admin():
    """Check if current user is admin"""
    @jwt_required()
    def _check_admin():
        current_user_id = get_jwt_identity()
        user = User.query.get(current_user_id)
        return user and user.has_role('admin')
    return _check_admin()

def get_user_permissions():
    """Get current user permissions"""
    @jwt_required()
    def _get_permissions():
        current_user_id = get_jwt_identity()
        user = User.query.get(current_user_id)
        if not user:
            return []
        
        permissions = set()
        for user_role in user.user_roles:
            if user_role.role.permissions:
                permissions.update(user_role.role.permissions)
        
        return list(permissions)
    return _get_permissions()
