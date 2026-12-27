import os

# XAMPP defaults: user "root", empty password, port 3306
DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = int(os.getenv("DB_PORT", 3306))
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "advisory_system")

SECRET_KEY = os.getenv("SECRET_KEY", "change-this-secret-key-before-deployment")
TOKEN_HOURS = 8
