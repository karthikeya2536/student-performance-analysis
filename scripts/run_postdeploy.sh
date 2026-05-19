#!/bin/sh
set -e

echo "Installing requirements (if needed)..."
pip install -r requirements.txt

echo "Running migrations..."
python manage.py migrate --noinput

echo "Collecting static files..."
python manage.py collectstatic --noinput

echo "Creating superuser (if env vars set)..."
python scripts/create_superuser_noninteractive.py

echo "Post-deploy tasks complete."
