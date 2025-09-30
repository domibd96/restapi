from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import func, extract
from app import db
from app.models.transaction import Transaction
from app.models.account import Account
from app.models.budget import Budget
from app.models.goal import FinancialGoal
from app.api.v1 import api_bp
from app.auth.decorators import require_permission
from datetime import datetime, date, timedelta
from decimal import Decimal

@api_bp.route('/analytics/dashboard', methods=['GET'])
@jwt_required()
@require_permission('read:analytics')
def get_dashboard_analytics():
    """Get dashboard analytics"""
    current_user_id = get_jwt_identity()
    
    # Date range (default: current month)
    end_date = date.today()
    start_date = date(end_date.year, end_date.month, 1)
    
    if request.args.get('start_date'):
        start_date = datetime.strptime(request.args.get('start_date'), '%Y-%m-%d').date()
    if request.args.get('end_date'):
        end_date = datetime.strptime(request.args.get('end_date'), '%Y-%m-%d').date()
    
    # Total income and expenses
    total_income = db.session.query(func.sum(Transaction.amount))\
                            .filter(Transaction.user_id == current_user_id)\
                            .filter(Transaction.transaction_type == 'income')\
                            .filter(Transaction.transaction_date >= start_date)\
                            .filter(Transaction.transaction_date <= end_date)\
                            .scalar() or Decimal('0')
    
    total_expenses = db.session.query(func.sum(Transaction.amount))\
                              .filter(Transaction.user_id == current_user_id)\
                              .filter(Transaction.transaction_type == 'expense')\
                              .filter(Transaction.transaction_date >= start_date)\
                              .filter(Transaction.transaction_date <= end_date)\
                              .scalar() or Decimal('0')
    
    # Account balances - einfach aus der DB nehmen
    accounts = Account.get_user_accounts(current_user_id)
    total_balance = sum(float(account.balance) for account in accounts)
    
    print(f"Dashboard Debug: Found {len(accounts)} accounts")
    for account in accounts:
        print(f"  Account: {account.name}, Balance: {account.balance}")
    print(f"Total Balance: {total_balance}")
    
    # Active budgets
    active_budgets = Budget.get_active_budgets(current_user_id)
    budgets_over_limit = [b for b in active_budgets if b.is_over_budget()]
    
    # Active goals
    active_goals = FinancialGoal.get_user_goals(current_user_id, status='active')
    achieved_goals = FinancialGoal.get_achieved_goals(current_user_id)
    
    return jsonify({
        'period': {
            'start_date': start_date.isoformat(),
            'end_date': end_date.isoformat()
        },
        'summary': {
            'total_income': float(total_income),
            'total_expenses': float(total_expenses),
            'net_worth': float(total_income - total_expenses),
            'total_balance': float(total_balance)
        },
        'accounts': {
            'total_count': len(accounts),
            'total_balance': float(total_balance)
        },
        'budgets': {
            'active_count': len(active_budgets),
            'over_limit_count': len(budgets_over_limit)
        },
        'goals': {
            'active_count': len(active_goals),
            'achieved_count': len(achieved_goals)
        }
    }), 200

@api_bp.route('/analytics/expenses-by-category', methods=['GET'])
@jwt_required()
@require_permission('read:analytics')
def get_expenses_by_category():
    """Get expenses breakdown by category"""
    current_user_id = get_jwt_identity()
    
    # Date range
    end_date = date.today()
    start_date = date(end_date.year, end_date.month, 1)
    
    if request.args.get('start_date'):
        start_date = datetime.strptime(request.args.get('start_date'), '%Y-%m-%d').date()
    if request.args.get('end_date'):
        end_date = datetime.strptime(request.args.get('end_date'), '%Y-%m-%d').date()
    
    # Query expenses by category
    expenses_by_category = db.session.query(
        Transaction.category_id,
        func.sum(Transaction.amount).label('total_amount')
    ).filter(Transaction.user_id == current_user_id)\
     .filter(Transaction.transaction_type == 'expense')\
     .filter(Transaction.transaction_date >= start_date)\
     .filter(Transaction.transaction_date <= end_date)\
     .group_by(Transaction.category_id)\
     .all()
    
    # Get category names
    categories = {}
    for category_id, total_amount in expenses_by_category:
        if category_id:
            from app.models.transaction import Category
            category = Category.query.get(category_id)
            categories[category.name if category else 'Uncategorized'] = float(total_amount)
    
    return jsonify({
        'period': {
            'start_date': start_date.isoformat(),
            'end_date': end_date.isoformat()
        },
        'expenses_by_category': categories,
        'total_expenses': sum(categories.values())
    }), 200

@api_bp.route('/analytics/monthly-trends', methods=['GET'])
@jwt_required()
@require_permission('read:analytics')
def get_monthly_trends():
    """Get monthly income/expense trends"""
    current_user_id = get_jwt_identity()
    
    # Get last 12 months
    end_date = date.today()
    start_date = date(end_date.year - 1, end_date.month, 1)
    
    # Monthly income
    monthly_income = db.session.query(
        extract('year', Transaction.transaction_date).label('year'),
        extract('month', Transaction.transaction_date).label('month'),
        func.sum(Transaction.amount).label('total')
    ).filter(Transaction.user_id == current_user_id)\
     .filter(Transaction.transaction_type == 'income')\
     .filter(Transaction.transaction_date >= start_date)\
     .group_by(extract('year', Transaction.transaction_date), extract('month', Transaction.transaction_date))\
     .all()
    
    # Monthly expenses
    monthly_expenses = db.session.query(
        extract('year', Transaction.transaction_date).label('year'),
        extract('month', Transaction.transaction_date).label('month'),
        func.sum(Transaction.amount).label('total')
    ).filter(Transaction.user_id == current_user_id)\
     .filter(Transaction.transaction_type == 'expense')\
     .filter(Transaction.transaction_date >= start_date)\
     .group_by(extract('year', Transaction.transaction_date), extract('month', Transaction.transaction_date))\
     .all()
    
    # Format data
    trends = {}
    for year, month, total in monthly_income:
        key = f"{int(year)}-{int(month):02d}"
        if key not in trends:
            trends[key] = {'income': 0, 'expenses': 0}
        trends[key]['income'] = float(total)
    
    for year, month, total in monthly_expenses:
        key = f"{int(year)}-{int(month):02d}"
        if key not in trends:
            trends[key] = {'income': 0, 'expenses': 0}
        trends[key]['expenses'] = float(total)
        trends[key]['net'] = trends[key]['income'] - trends[key]['expenses']
    
    return jsonify({
        'monthly_trends': trends,
        'period': {
            'start_date': start_date.isoformat(),
            'end_date': end_date.isoformat()
        }
    }), 200

@api_bp.route('/analytics/account-balances', methods=['GET'])
@jwt_required()
@require_permission('read:analytics')
def get_account_balances():
    """Get account balance analytics"""
    current_user_id = get_jwt_identity()
    
    accounts = Account.get_user_accounts(current_user_id)
    
    # Group by account type
    balances_by_type = {}
    for account in accounts:
        account_type = account.account_type
        if account_type not in balances_by_type:
            balances_by_type[account_type] = {
                'count': 0,
                'total_balance': 0,
                'accounts': []
            }
        
        balances_by_type[account_type]['count'] += 1
        balances_by_type[account_type]['total_balance'] += float(account.balance)
        balances_by_type[account_type]['accounts'].append({
            'id': account.id,
            'name': account.name,
            'balance': float(account.balance),
            'currency': account.currency_code
        })
    
    return jsonify({
        'balances_by_type': balances_by_type,
        'total_balance': sum(float(account.balance) for account in accounts)
    }), 200

@api_bp.route('/analytics/budget-performance', methods=['GET'])
@jwt_required()
@require_permission('read:analytics')
def get_budget_performance():
    """Get budget performance analytics"""
    current_user_id = get_jwt_identity()
    
    active_budgets = Budget.get_active_budgets(current_user_id)
    
    performance_data = []
    for budget in active_budgets:
        progress_data = budget.get_progress_data()
        performance_data.append({
            'budget_id': budget.id,
            'name': budget.name,
            'category': budget.category.name if budget.category else 'General',
            'budget_amount': progress_data['budget_amount'],
            'spent_amount': progress_data['spent_amount'],
            'remaining_amount': progress_data['remaining_amount'],
            'spent_percentage': progress_data['spent_percentage'],
            'status': progress_data['status'],
            'period': {
                'start': budget.period_start.isoformat(),
                'end': budget.period_end.isoformat()
            }
        })
    
    return jsonify({
        'budget_performance': performance_data,
        'summary': {
            'total_budgets': len(active_budgets),
            'over_budget_count': len([b for b in active_budgets if b.is_over_budget()]),
            'warning_count': len([b for b in active_budgets if b.is_near_limit() and not b.is_over_budget()])
        }
    }), 200
