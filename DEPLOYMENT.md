# EduPredict Deployment Guide

## 1) Backend (Django API)

1. Create and activate virtual environment.
2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Create `.env` from `.env.example` and set real values.
4. Apply database migrations:

```bash
python manage.py migrate
```

5. Create staff account for secure write operations:

```bash
python manage.py createsuperuser
```

6. Run checks before release:

```bash
python manage.py check --deploy
python manage.py test
```

7. Start with Gunicorn in production:

```bash
gunicorn student_performance_analysis.wsgi:application --bind 0.0.0.0:8000 --workers 3
```

## 2) Frontend (Next.js)

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` from `frontend/.env.example` and set API URL.
3. Build and run:

```bash
npm run build
npm run start
```

## 3) Security Checklist

- Keep `DJANGO_DEBUG=false` in production.
- Use HTTPS at load balancer/reverse proxy.
- Keep `EDUPREDICT_REQUIRE_AUTH_FOR_WRITE=true`.
- Restrict `DJANGO_ALLOWED_HOSTS`, CORS, and CSRF trusted origins.
- Rotate `DJANGO_SECRET_KEY` when compromised.

## 4) Monitoring and Health

- API root: `/api/`
- Health endpoint: `/api/health/`
- Track application logs and request error rates.

## 5) Data Governance for School Data

- Limit database access to authorized staff only.
- Enforce backups and retention policies.
- Avoid sharing exported student data outside approved channels.
