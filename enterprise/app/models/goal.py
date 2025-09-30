from datetime import datetime, date
from app import db
from decimal import Decimal
import uuid

class FinancialGoal(db.Model):
    __tablename__ = 'financial_goals'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False, index=True)
    
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    target_amount = db.Column(db.Numeric(15, 2), nullable=False)
    current_amount = db.Column(db.Numeric(15, 2), default=Decimal('0.00'))
    currency_code = db.Column(db.String(3), nullable=False, default='EUR')
    target_date = db.Column(db.Date)
    goal_type = db.Column(db.String(50), nullable=False)  # savings, debt_payoff, investment
    
    is_achieved = db.Column(db.Boolean, default=False)
    achieved_at = db.Column(db.DateTime)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Valid goal types
    GOAL_TYPES = ['savings', 'debt_payoff', 'investment', 'emergency_fund', 'vacation', 'education', 'home', 'car']
    
    def __init__(self, **kwargs):
        super(FinancialGoal, self).__init__(**kwargs)
        if isinstance(self.target_amount, (int, float)):
            self.target_amount = Decimal(str(self.target_amount))
        if isinstance(self.current_amount, (int, float)):
            self.current_amount = Decimal(str(self.current_amount))
        if self.current_amount is None:
            self.current_amount = Decimal('0.00')
    
    def update_progress(self, amount):
        """Update the current progress towards the goal"""
        self.current_amount += Decimal(str(amount))
        self.updated_at = datetime.utcnow()
        
        # Check if goal is achieved
        if self.current_amount >= self.target_amount and not self.is_achieved:
            self.achieve_goal()
    
    def achieve_goal(self):
        """Mark the goal as achieved"""
        self.is_achieved = True
        self.achieved_at = datetime.utcnow()
        self.updated_at = datetime.utcnow()
    
    def reset_goal(self):
        """Reset the goal progress"""
        self.current_amount = Decimal('0.00')
        self.is_achieved = False
        self.achieved_at = None
        self.updated_at = datetime.utcnow()
    
    def get_progress_percentage(self):
        """Calculate progress percentage"""
        if self.target_amount == 0:
            return Decimal('0')
        return (self.current_amount / self.target_amount) * 100
    
    def get_remaining_amount(self):
        """Calculate remaining amount to reach goal"""
        return max(Decimal('0'), self.target_amount - self.current_amount)
    
    def get_days_remaining(self):
        """Calculate days remaining to target date"""
        if not self.target_date:
            return None
        today = date.today()
        if self.target_date <= today:
            return 0
        return (self.target_date - today).days
    
    def get_daily_target(self):
        """Calculate daily amount needed to reach goal"""
        days_remaining = self.get_days_remaining()
        if not days_remaining or days_remaining <= 0:
            return Decimal('0')
        return self.get_remaining_amount() / days_remaining
    
    def get_monthly_target(self):
        """Calculate monthly amount needed to reach goal"""
        days_remaining = self.get_days_remaining()
        if not days_remaining or days_remaining <= 0:
            return Decimal('0')
        return self.get_remaining_amount() / (days_remaining / 30.44)  # Average days per month
    
    def get_status(self):
        """Get goal status: 'not_started', 'in_progress', 'achieved', 'overdue'"""
        if self.is_achieved:
            return 'achieved'
        
        today = date.today()
        if self.target_date and self.target_date < today and not self.is_achieved:
            return 'overdue'
        
        if self.current_amount > 0:
            return 'in_progress'
        else:
            return 'not_started'
    
    def get_progress_data(self):
        """Get detailed progress information"""
        return {
            'target_amount': float(self.target_amount),
            'current_amount': float(self.current_amount),
            'remaining_amount': float(self.get_remaining_amount()),
            'progress_percentage': float(self.get_progress_percentage()),
            'daily_target': float(self.get_daily_target()),
            'monthly_target': float(self.get_monthly_target()),
            'days_remaining': self.get_days_remaining(),
            'status': self.get_status(),
            'is_achieved': self.is_achieved,
            'achieved_at': self.achieved_at.isoformat() if self.achieved_at else None
        }
    
    @classmethod
    def get_user_goals(cls, user_id, goal_type=None, status=None):
        """Get goals for a user with optional filtering"""
        query = cls.query.filter_by(user_id=user_id)
        
        if goal_type:
            query = query.filter_by(goal_type=goal_type)
        
        if status == 'achieved':
            query = query.filter_by(is_achieved=True)
        elif status == 'active':
            query = query.filter_by(is_achieved=False)
        elif status == 'overdue':
            query = query.filter_by(is_achieved=False)
            query = query.filter(cls.target_date < date.today())
        
        return query.order_by(cls.target_date.asc().nullslast()).all()
    
    @classmethod
    def get_achieved_goals(cls, user_id):
        """Get all achieved goals for a user"""
        return cls.query.filter_by(user_id=user_id, is_achieved=True)\
                      .order_by(cls.achieved_at.desc()).all()
    
    @classmethod
    def get_overdue_goals(cls, user_id):
        """Get overdue goals for a user"""
        return cls.query.filter_by(user_id=user_id, is_achieved=False)\
                      .filter(cls.target_date < date.today())\
                      .order_by(cls.target_date.asc()).all()
    
    @classmethod
    def get_goals_by_type(cls, user_id, goal_type):
        """Get goals of specific type for a user"""
        return cls.query.filter_by(user_id=user_id, goal_type=goal_type)\
                      .order_by(cls.target_date.asc().nullslast()).all()
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'description': self.description,
            'target_amount': float(self.target_amount),
            'current_amount': float(self.current_amount),
            'currency_code': self.currency_code,
            'target_date': self.target_date.isoformat() if self.target_date else None,
            'goal_type': self.goal_type,
            'is_achieved': self.is_achieved,
            'achieved_at': self.achieved_at.isoformat() if self.achieved_at else None,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat()
        }
    
    def to_dict_with_progress(self):
        """Include progress information in the response"""
        data = self.to_dict()
        data.update(self.get_progress_data())
        return data
    
    def __repr__(self):
        return f'<FinancialGoal {self.title} ({self.goal_type})>'
