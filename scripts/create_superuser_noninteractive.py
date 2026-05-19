import os
import sys

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'student_performance_analysis.settings')

import django
django.setup()

from django.contrib.auth import get_user_model


def main():
    User = get_user_model()
    username = os.environ.get('DJANGO_ADMIN_USERNAME', 'admin')
    email = os.environ.get('DJANGO_ADMIN_EMAIL', 'admin@example.com')
    password = os.environ.get('DJANGO_ADMIN_PASSWORD')

    if not password:
        print('DJANGO_ADMIN_PASSWORD not set. Skipping superuser creation.')
        return

    if User.objects.filter(username=username).exists():
        print(f'Superuser "{username}" already exists. Skipping.')
        return

    User.objects.create_superuser(username=username, email=email, password=password)
    print(f'Created superuser: {username}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('Error creating superuser:', e)
        sys.exit(1)
