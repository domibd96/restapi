from datetime import datetime
from app import db
import uuid
import json

class AuditLog(db.Model):
    __tablename__ = 'audit_log'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=True, index=True)
    action = db.Column(db.String(100), nullable=False)
    resource_type = db.Column(db.String(50), nullable=False)
    resource_id = db.Column(db.String(36))
    old_values = db.Column(db.JSON)
    new_values = db.Column(db.JSON)
    ip_address = db.Column(db.String(45))  # IPv6 compatible
    user_agent = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    
    # Valid actions
    ACTIONS = ['create', 'read', 'update', 'delete', 'login', 'logout', 'register', 'password_change']
    
    # Valid resource types
    RESOURCE_TYPES = ['user', 'account', 'transaction', 'category', 'budget', 'goal', 'role']
    
    def __init__(self, **kwargs):
        super(AuditLog, self).__init__(**kwargs)
        # Ensure JSON fields are properly formatted
        if isinstance(self.old_values, dict):
            self.old_values = self.old_values
        if isinstance(self.new_values, dict):
            self.new_values = self.new_values
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'action': self.action,
            'resource_type': self.resource_type,
            'resource_id': self.resource_id,
            'old_values': self.old_values,
            'new_values': self.new_values,
            'ip_address': self.ip_address,
            'user_agent': self.user_agent,
            'created_at': self.created_at.isoformat()
        }
    
    @classmethod
    def log_action(cls, user_id=None, action=None, resource_type=None, 
                   resource_id=None, old_values=None, new_values=None,
                   ip_address=None, user_agent=None):
        """Create an audit log entry"""
        audit_entry = cls(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            old_values=old_values,
            new_values=new_values,
            ip_address=ip_address,
            user_agent=user_agent
        )
        db.session.add(audit_entry)
        db.session.commit()
        return audit_entry
    
    @classmethod
    def get_user_audit_log(cls, user_id, limit=100):
        """Get audit log for a specific user"""
        return cls.query.filter_by(user_id=user_id)\
                      .order_by(cls.created_at.desc())\
                      .limit(limit).all()
    
    @classmethod
    def get_resource_audit_log(cls, resource_type, resource_id, limit=50):
        """Get audit log for a specific resource"""
        return cls.query.filter_by(resource_type=resource_type, resource_id=resource_id)\
                      .order_by(cls.created_at.desc())\
                      .limit(limit).all()
    
    @classmethod
    def get_audit_log_by_action(cls, action, limit=100):
        """Get audit log entries by action type"""
        return cls.query.filter_by(action=action)\
                      .order_by(cls.created_at.desc())\
                      .limit(limit).all()
    
    @classmethod
    def get_audit_log_by_date_range(cls, start_date, end_date, limit=1000):
        """Get audit log entries within date range"""
        return cls.query.filter(cls.created_at >= start_date)\
                      .filter(cls.created_at <= end_date)\
                      .order_by(cls.created_at.desc())\
                      .limit(limit).all()
    
    @classmethod
    def get_recent_activity(cls, user_id=None, limit=20):
        """Get recent activity for a user or globally"""
        query = cls.query
        if user_id:
            query = query.filter_by(user_id=user_id)
        
        return query.order_by(cls.created_at.desc()).limit(limit).all()
    
    @classmethod
    def get_security_events(cls, limit=100):
        """Get security-related audit events"""
        security_actions = ['login', 'logout', 'register', 'password_change']
        return cls.query.filter(cls.action.in_(security_actions))\
                      .order_by(cls.created_at.desc())\
                      .limit(limit).all()
    
    def __repr__(self):
        return f'<AuditLog {self.action} {self.resource_type} by {self.user_id}>'
