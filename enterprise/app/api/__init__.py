from flask import Blueprint

api_bp = Blueprint('api', __name__)

from .v1 import api_bp as v1_bp
