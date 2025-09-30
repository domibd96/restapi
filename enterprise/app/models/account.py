from datetime import datetime
from app import db
from decimal import Decimal
import uuid

class Account(db.Model):
    __tablename__ = 'accounts'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False, index=True)
    name = db.Column(db.String(100), nullable=False)
    account_type = db.Column(db.String(50), nullable=False)  # checking, savings, credit, investment
    currency_code = db.Column(db.String(3), nullable=False, default='EUR')
    balance = db.Column(db.Numeric(15, 2), default=Decimal('0.00'))
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    transactions = db.relationship('Transaction', foreign_keys='Transaction.account_id', backref='account', lazy='dynamic', cascade='all, delete-orphan')
    transfer_to_transactions = db.relationship('Transaction', foreign_keys='Transaction.transfer_to_account_id', backref='transfer_to_account')
    
    # Valid account types
    ACCOUNT_TYPES = ['checking', 'savings', 'credit', 'investment', 'cash']
    
    # Valid currencies
    SUPPORTED_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY']
    
    def __init__(self, **kwargs):
        super(Account, self).__init__(**kwargs)
        if self.balance is None:
            self.balance = Decimal('0.00')
    
    def update_balance(self, amount):
        """Update account balance with a transaction amount"""
        self.balance += Decimal(str(amount))
        self.updated_at = datetime.utcnow()
    
    def get_balance_in_currency(self, target_currency):
        """Get balance converted to target currency"""
        if self.currency_code == target_currency:
            return self.balance
        # TODO: Implement currency conversion
        return self.balance
    
    def get_recent_transactions(self, limit=10):
        """Get recent transactions for this account"""
        return self.transactions.order_by(Transaction.transaction_date.desc()).limit(limit).all()
    
    def get_transactions_by_date_range(self, start_date, end_date):
        """Get transactions within date range"""
        return self.transactions.filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date <= end_date
        ).order_by(Transaction.transaction_date.desc()).all()
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'name': self.name,
            'account_type': self.account_type,
            'currency_code': self.currency_code,
            'balance': float(self.balance),
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat()
        }
    
    def to_dict_with_transactions(self, limit=5):
        """Include recent transactions in the response"""
        data = self.to_dict()
        data['recent_transactions'] = [t.to_dict() for t in self.get_recent_transactions(limit)]
        return data
    
    @classmethod
    def get_user_accounts(cls, user_id):
        """Get all active accounts for a user"""
        return cls.query.filter_by(user_id=user_id, is_active=True).all()
    
    @classmethod
    def get_accounts_by_type(cls, user_id, account_type):
        """Get accounts of specific type for a user"""
        return cls.query.filter_by(
            user_id=user_id, 
            account_type=account_type, 
            is_active=True
        ).all()
    
    def __repr__(self):
        return f'<Account {self.name} ({self.account_type})>'
