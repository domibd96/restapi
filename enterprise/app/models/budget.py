from datetime import datetime, date
from app import db
from decimal import Decimal
import uuid
from sqlalchemy import func

class Budget(db.Model):
    __tablename__ = 'budgets'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False, index=True)
    category_id = db.Column(db.String(36), db.ForeignKey('categories.id'))
    
    name = db.Column(db.String(100), nullable=False)
    amount = db.Column(db.Numeric(15, 2), nullable=False)
    currency_code = db.Column(db.String(3), nullable=False, default='EUR')
    budget_type = db.Column(db.String(20), nullable=False)  # monthly, weekly, yearly, custom
    period_start = db.Column(db.Date, nullable=False)
    period_end = db.Column(db.Date, nullable=False)
    
    # Budget Rules
    alert_threshold = db.Column(db.Numeric(5, 2), default=Decimal('80.00'))  # percentage
    is_active = db.Column(db.Boolean, default=True)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Valid budget types
    BUDGET_TYPES = ['monthly', 'weekly', 'yearly', 'custom']
    
    def __init__(self, **kwargs):
        super(Budget, self).__init__(**kwargs)
        if isinstance(self.amount, (int, float)):
            self.amount = Decimal(str(self.amount))
        if isinstance(self.alert_threshold, (int, float)):
            self.alert_threshold = Decimal(str(self.alert_threshold))
    
    def get_spent_amount(self):
        """Calculate how much has been spent in this budget period"""
        from .transaction import Transaction
        
        spent = db.session.query(func.sum(Transaction.amount))\
                         .join(Transaction.category)\
                         .filter(Transaction.user_id == self.user_id)\
                         .filter(Transaction.transaction_type == 'expense')\
                         .filter(Transaction.transaction_date >= self.period_start)\
                         .filter(Transaction.transaction_date <= self.period_end)\
                         .scalar()
        
        if self.category_id:
            spent = db.session.query(func.sum(Transaction.amount))\
                             .filter(Transaction.user_id == self.user_id)\
                             .filter(Transaction.category_id == self.category_id)\
                             .filter(Transaction.transaction_type == 'expense')\
                             .filter(Transaction.transaction_date >= self.period_start)\
                             .filter(Transaction.transaction_date <= self.period_end)\
                             .scalar()
        
        return Decimal(str(spent or 0))
    
    def get_remaining_amount(self):
        """Calculate remaining budget amount"""
        spent = self.get_spent_amount()
        return self.amount - spent
    
    def get_spent_percentage(self):
        """Calculate percentage of budget spent"""
        if self.amount == 0:
            return Decimal('0')
        spent = self.get_spent_amount()
        return (spent / self.amount) * 100
    
    def is_over_budget(self):
        """Check if budget is exceeded"""
        return self.get_spent_amount() > self.amount
    
    def is_near_limit(self):
        """Check if budget is near the alert threshold"""
        percentage = self.get_spent_percentage()
        return percentage >= self.alert_threshold
    
    def get_status(self):
        """Get budget status: 'safe', 'warning', 'exceeded'"""
        percentage = self.get_spent_percentage()
        if percentage >= 100:
            return 'exceeded'
        elif percentage >= self.alert_threshold:
            return 'warning'
        else:
            return 'safe'
    
    def get_progress_data(self):
        """Get detailed progress information"""
        spent = self.get_spent_amount()
        remaining = self.get_remaining_amount()
        percentage = self.get_spent_percentage()
        status = self.get_status()
        
        return {
            'budget_amount': float(self.amount),
            'spent_amount': float(spent),
            'remaining_amount': float(remaining),
            'spent_percentage': float(percentage),
            'alert_threshold': float(self.alert_threshold),
            'status': status,
            'is_over_budget': self.is_over_budget(),
            'is_near_limit': self.is_near_limit()
        }
    
    @classmethod
    def get_active_budgets(cls, user_id):
        """Get all active budgets for a user"""
        today = date.today()
        return cls.query.filter_by(user_id=user_id, is_active=True)\
                      .filter(cls.period_start <= today)\
                      .filter(cls.period_end >= today)\
                      .all()
    
    @classmethod
    def get_budgets_by_period(cls, user_id, start_date, end_date):
        """Get budgets that overlap with the given period"""
        return cls.query.filter_by(user_id=user_id, is_active=True)\
                      .filter(
                          db.or_(
                              # Budget starts within period
                              db.and_(cls.period_start >= start_date, cls.period_start <= end_date),
                              # Budget ends within period
                              db.and_(cls.period_end >= start_date, cls.period_end <= end_date),
                              # Budget encompasses the entire period
                              db.and_(cls.period_start <= start_date, cls.period_end >= end_date)
                          )
                      ).all()
    
    @classmethod
    def get_overdue_budgets(cls, user_id):
        """Get budgets that are over their limit"""
        budgets = cls.get_active_budgets(user_id)
        return [budget for budget in budgets if budget.is_over_budget()]
    
    @classmethod
    def get_warning_budgets(cls, user_id):
        """Get budgets that are near their limit"""
        budgets = cls.get_active_budgets(user_id)
        return [budget for budget in budgets if budget.is_near_limit() and not budget.is_over_budget()]
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'category_id': self.category_id,
            'name': self.name,
            'amount': float(self.amount),
            'currency_code': self.currency_code,
            'budget_type': self.budget_type,
            'period_start': self.period_start.isoformat(),
            'period_end': self.period_end.isoformat(),
            'alert_threshold': float(self.alert_threshold),
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat(),
            'category_name': self.category.name if self.category else None
        }
    
    def to_dict_with_progress(self):
        """Include progress information in the response"""
        data = self.to_dict()
        data.update(self.get_progress_data())
        return data
    
    def __repr__(self):
        return f'<Budget {self.name} ({self.budget_type})>'
