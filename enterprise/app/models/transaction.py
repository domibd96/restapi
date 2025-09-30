from datetime import datetime, date
from app import db
from decimal import Decimal
import uuid
import json

class Category(db.Model):
    __tablename__ = 'categories'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=True, index=True)
    name = db.Column(db.String(100), nullable=False)
    parent_id = db.Column(db.String(36), db.ForeignKey('categories.id'))
    category_type = db.Column(db.String(20), nullable=False)  # income, expense, transfer
    color = db.Column(db.String(7))  # hex color
    icon = db.Column(db.String(50))
    is_system = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    transactions = db.relationship('Transaction', backref='category', lazy='dynamic')
    children = db.relationship('Category', backref=db.backref('parent', remote_side=[id]))
    
    # Valid category types
    CATEGORY_TYPES = ['income', 'expense', 'transfer']
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'name': self.name,
            'parent_id': self.parent_id,
            'category_type': self.category_type,
            'color': self.color,
            'icon': self.icon,
            'is_system': self.is_system,
            'created_at': self.created_at.isoformat()
        }
    
    @classmethod
    def get_user_categories(cls, user_id, category_type=None):
        """Get categories for a user, optionally filtered by type"""
        query = cls.query.filter_by(user_id=user_id)
        if category_type:
            query = query.filter_by(category_type=category_type)
        return query.order_by(cls.name).all()
    
    @classmethod
    def get_system_categories(cls, category_type=None):
        """Get system categories"""
        query = cls.query.filter_by(is_system=True)
        if category_type:
            query = query.filter_by(category_type=category_type)
        return query.order_by(cls.name).all()
    
    def __repr__(self):
        return f'<Category {self.name} ({self.category_type})>'

class Transaction(db.Model):
    __tablename__ = 'transactions'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False, index=True)
    account_id = db.Column(db.String(36), db.ForeignKey('accounts.id'), nullable=False, index=True)
    category_id = db.Column(db.String(36), db.ForeignKey('categories.id'))
    
    # Transaction Details
    amount = db.Column(db.Numeric(15, 2), nullable=False)
    currency_code = db.Column(db.String(3), nullable=False, default='EUR')
    description = db.Column(db.Text)
    transaction_type = db.Column(db.String(20), nullable=False)  # income, expense, transfer
    transaction_date = db.Column(db.Date, nullable=False, index=True)
    
    # Transfer Details
    transfer_to_account_id = db.Column(db.String(36), db.ForeignKey('accounts.id'))
    transfer_exchange_rate = db.Column(db.Numeric(10, 6))
    
    # Metadata
    tags = db.Column(db.JSON)  # List of tags
    attachments = db.Column(db.JSON)  # File references
    is_recurring = db.Column(db.Boolean, default=False)
    recurring_pattern = db.Column(db.JSON)  # Recurring transaction pattern
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Valid transaction types
    TRANSACTION_TYPES = ['income', 'expense', 'transfer']
    
    def __init__(self, **kwargs):
        super(Transaction, self).__init__(**kwargs)
        if isinstance(self.amount, (int, float)):
            self.amount = Decimal(str(self.amount))
        if self.tags is None:
            self.tags = []
        if self.attachments is None:
            self.attachments = []
    
    def process_transaction(self):
        """Process the transaction and update account balances"""
        if self.transaction_type == 'income':
            self.account.update_balance(self.amount)
        elif self.transaction_type == 'expense':
            self.account.update_balance(-self.amount)
        elif self.transaction_type == 'transfer':
            if self.transfer_to_account_id:
                # Debit from source account
                self.account.update_balance(-self.amount)
                # Credit to destination account
                transfer_amount = self.amount
                if self.transfer_exchange_rate:
                    transfer_amount = self.amount * self.transfer_exchange_rate
                self.transfer_to_account.update_balance(transfer_amount)
    
    def reverse_transaction(self):
        """Reverse the transaction and update account balances"""
        if self.transaction_type == 'income':
            self.account.update_balance(-self.amount)
        elif self.transaction_type == 'expense':
            self.account.update_balance(self.amount)
        elif self.transaction_type == 'transfer':
            if self.transfer_to_account_id:
                # Credit back to source account
                self.account.update_balance(self.amount)
                # Debit from destination account
                transfer_amount = self.amount
                if self.transfer_exchange_rate:
                    transfer_amount = self.amount * self.transfer_exchange_rate
                self.transfer_to_account.update_balance(-transfer_amount)
    
    def add_tag(self, tag):
        """Add a tag to the transaction"""
        if self.tags is None:
            self.tags = []
        if tag not in self.tags:
            self.tags.append(tag)
    
    def remove_tag(self, tag):
        """Remove a tag from the transaction"""
        if self.tags and tag in self.tags:
            self.tags.remove(tag)
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'account_id': self.account_id,
            'category_id': self.category_id,
            'amount': float(self.amount),
            'currency_code': self.currency_code,
            'description': self.description,
            'transaction_type': self.transaction_type,
            'transaction_date': self.transaction_date.isoformat(),
            'transfer_to_account_id': self.transfer_to_account_id,
            'transfer_exchange_rate': float(self.transfer_exchange_rate) if self.transfer_exchange_rate else None,
            'tags': self.tags or [],
            'attachments': self.attachments or [],
            'is_recurring': self.is_recurring,
            'recurring_pattern': self.recurring_pattern,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat(),
            'account_name': self.account.name if self.account else None,
            'category_name': self.category.name if self.category else None
        }
    
    @classmethod
    def get_user_transactions(cls, user_id, page=1, per_page=50):
        """Get paginated transactions for a user"""
        return cls.query.filter_by(user_id=user_id)\
                      .order_by(cls.transaction_date.desc())\
                      .paginate(page=page, per_page=per_page, error_out=False)
    
    @classmethod
    def get_transactions_by_date_range(cls, user_id, start_date, end_date):
        """Get transactions within date range"""
        return cls.query.filter_by(user_id=user_id)\
                      .filter(cls.transaction_date >= start_date)\
                      .filter(cls.transaction_date <= end_date)\
                      .order_by(cls.transaction_date.desc()).all()
    
    @classmethod
    def get_transactions_by_category(cls, user_id, category_id):
        """Get transactions for a specific category"""
        return cls.query.filter_by(user_id=user_id, category_id=category_id)\
                      .order_by(cls.transaction_date.desc()).all()
    
    @classmethod
    def get_transactions_by_account(cls, user_id, account_id):
        """Get transactions for a specific account"""
        return cls.query.filter_by(user_id=user_id, account_id=account_id)\
                      .order_by(cls.transaction_date.desc()).all()
    
    @classmethod
    def search_transactions(cls, user_id, search_term):
        """Search transactions by description"""
        return cls.query.filter_by(user_id=user_id)\
                      .filter(cls.description.ilike(f'%{search_term}%'))\
                      .order_by(cls.transaction_date.desc()).all()
    
    def __repr__(self):
        return f'<Transaction {self.description} ({self.amount} {self.currency_code})>'
