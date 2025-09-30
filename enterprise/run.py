#!/usr/bin/env python3
"""
Enterprise Personal Finance API
Run this file to start the application
"""

import os
from app import create_app, db
from app.models import *

# Create Flask app
app = create_app(os.getenv('FLASK_ENV', 'development'))

def create_tables():
    """Create database tables if they don't exist"""
    with app.app_context():
        # Only create tables if they don't exist (preserves data!)
        db.create_all()
        print("✅ Database tables ready!")

def create_default_data():
    """Create default roles and categories"""
    with app.app_context():
        from app.models.user import Role
        from app.models.transaction import Category
        
        # Create default roles
        if not Role.query.filter_by(name='user').first():
            user_role = Role(
                name='user',
                description='Basic user with standard permissions',
                permissions=[
                    'read:profile', 'write:profile',
                    'read:accounts', 'write:accounts',
                    'read:transactions', 'write:transactions',
                    'read:budgets', 'write:budgets',
                    'read:goals', 'write:goals'
                ]
            )
            db.session.add(user_role)
        
        if not Role.query.filter_by(name='admin').first():
            admin_role = Role(
                name='admin',
                description='Administrator with full access',
                permissions=[
                    'read:profile', 'write:profile',
                    'read:accounts', 'write:accounts',
                    'read:transactions', 'write:transactions', 'delete:transactions',
                    'read:budgets', 'write:budgets',
                    'read:goals', 'write:goals',
                    'read:analytics', 'read:reports',
                    'admin:users', 'admin:system'
                ]
            )
            db.session.add(admin_role)
        
        # Create default categories
        default_categories = [
            {'name': 'Gehalt', 'category_type': 'income', 'is_system': True},
            {'name': 'Freelance', 'category_type': 'income', 'is_system': True},
            {'name': 'Investitionen', 'category_type': 'income', 'is_system': True},
            {'name': 'Lebensmittel', 'category_type': 'expense', 'is_system': True},
            {'name': 'Transport', 'category_type': 'expense', 'is_system': True},
            {'name': 'Wohnen', 'category_type': 'expense', 'is_system': True},
            {'name': 'Unterhaltung', 'category_type': 'expense', 'is_system': True},
            {'name': 'Gesundheit', 'category_type': 'expense', 'is_system': True},
            {'name': 'Bildung', 'category_type': 'expense', 'is_system': True},
            {'name': 'Sparen', 'category_type': 'expense', 'is_system': True}
        ]
        
        for cat_data in default_categories:
            if not Category.query.filter_by(name=cat_data['name'], is_system=True).first():
                category = Category(**cat_data)
                db.session.add(category)
        
        db.session.commit()
        print("✅ Default roles and categories created!")

if __name__ == '__main__':
    # Initialize database
    create_tables()
    create_default_data()
    
    # Development server
    app.run(
        host='0.0.0.0',
        port=int(os.environ.get('PORT', 5000)),
        debug=app.config['DEBUG']
    )
