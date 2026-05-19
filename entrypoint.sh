#!/bin/sh
set -e

# Run migrations, collectstatic, then start Gunicorn
echo "Running migrations..."
python manage.py migrate --noinput

echo "Collecting static files..."
python manage.py collectstatic --noinput

echo "Starting server..."
WORKERS=${WEB_CONCURRENCY:-1}
exec gunicorn student_performance_analysis.wsgi:application \
  --bind 0.0.0.0:${PORT:-8080} \
  --workers ${WORKERS} \
  --threads 2
