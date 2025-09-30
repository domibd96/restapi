from flask import Flask, request, jsonify, render_template
from flask_restful import Api, Resource, reqparse
from datetime import datetime
import json

app = Flask(__name__)
api = Api(app)

# In-Memory Storage (für Demo - in Produktion würde man eine Datenbank verwenden)
income_data = []
expense_data = []
budget_data = []

# Helper functions
def generate_id(data_list):
    return len(data_list) + 1

def find_item_by_id(data_list, item_id):
    for item in data_list:
        if item['id'] == item_id:
            return item
    return None

# Income Resource
class Income(Resource):
    def get(self, income_id=None):
        if income_id:
            income = find_item_by_id(income_data, income_id)
            if income:
                return income, 200
            return {"message": "Income not found"}, 404
        
        return {"income": income_data}, 200
    
    def post(self):
        parser = reqparse.RequestParser()
        parser.add_argument('amount', type=float, required=True, help='Amount is required')
        parser.add_argument('source', type=str, required=True, help='Source is required')
        parser.add_argument('category', type=str, default='salary')
        parser.add_argument('date', type=str, default=datetime.now().isoformat())
        parser.add_argument('recurring', type=bool, default=False)
        
        args = parser.parse_args()
        
        new_income = {
            'id': generate_id(income_data),
            'amount': args['amount'],
            'source': args['source'],
            'category': args['category'],
            'date': args['date'],
            'recurring': args['recurring']
        }
        
        income_data.append(new_income)
        return new_income, 201

# Expense Resource
class Expense(Resource):
    def get(self, expense_id=None):
        if expense_id:
            expense = find_item_by_id(expense_data, expense_id)
            if expense:
                return expense, 200
            return {"message": "Expense not found"}, 404
        
        return {"expenses": expense_data}, 200
    
    def post(self):
        parser = reqparse.RequestParser()
        parser.add_argument('amount', type=float, required=True, help='Amount is required')
        parser.add_argument('description', type=str, required=True, help='Description is required')
        parser.add_argument('category', type=str, required=True, help='Category is required')
        parser.add_argument('date', type=str, default=datetime.now().isoformat())
        
        args = parser.parse_args()
        
        new_expense = {
            'id': generate_id(expense_data),
            'amount': args['amount'],
            'description': args['description'],
            'category': args['category'],
            'date': args['date']
        }
        
        expense_data.append(new_expense)
        return new_expense, 201

# Budget Resource
class Budget(Resource):
    def get(self, budget_id=None):
        if budget_id:
            budget = find_item_by_id(budget_data, budget_id)
            if budget:
                return budget, 200
            return {"message": "Budget not found"}, 404
        
        return {"budgets": budget_data}, 200
    
    def post(self):
        parser = reqparse.RequestParser()
        parser.add_argument('category', type=str, required=True, help='Category is required')
        parser.add_argument('amount', type=float, required=True, help='Amount is required')
        parser.add_argument('month', type=str, required=True, help='Month is required (YYYY-MM)')
        
        args = parser.parse_args()
        
        new_budget = {
            'id': generate_id(budget_data),
            'category': args['category'],
            'amount': args['amount'],
            'month': args['month'],
            'created_at': datetime.now().isoformat()
        }
        
        budget_data.append(new_budget)
        return new_budget, 201

# Financial Summary Resource
class Summary(Resource):
    def get(self):
        total_income = sum(item['amount'] for item in income_data)
        total_expenses = sum(item['amount'] for item in expense_data)
        net_worth = total_income - total_expenses
        
        # Category breakdown
        expense_categories = {}
        for expense in expense_data:
            category = expense['category']
            expense_categories[category] = expense_categories.get(category, 0) + expense['amount']
        
        return {
            'total_income': total_income,
            'total_expenses': total_expenses,
            'net_worth': net_worth,
            'expense_breakdown': expense_categories,
            'transaction_count': {
                'income': len(income_data),
                'expenses': len(expense_data)
            }
        }, 200

# Home endpoint - Frontend
@app.route("/")
def home():
    return render_template('index.html')

# API Info endpoint
@app.route("/api")
def api_info():
    return {
        "message": "Personal Finance API",
        "endpoints": {
            "income": "/api/income",
            "expenses": "/api/expenses", 
            "budgets": "/api/budgets",
            "summary": "/api/summary"
        }
    }

# API Routes
api.add_resource(Income, '/api/income', '/api/income/<int:income_id>')
api.add_resource(Expense, '/api/expenses', '/api/expenses/<int:expense_id>')
api.add_resource(Budget, '/api/budgets', '/api/budgets/<int:budget_id>')
api.add_resource(Summary, '/api/summary')

if __name__ == "__main__":
    app.run(debug=True)