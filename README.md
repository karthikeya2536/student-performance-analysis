# EduPredict - School Performance Intelligence Platform

EduPredict is a production-oriented student performance analytics platform for schools. It combines a Django REST backend with a Next.js dashboard and a machine learning pipeline that continuously retrains and predicts scores.

## Highlights

- Live student analytics dashboard (Next.js + TypeScript)
- Secure Django REST API with pagination, throttling, and configurable write access
- Automatic model retraining on create, update, delete, and bulk upload
- Repeated-student historical learning (uses prior predicted/manual context)
- CSV/XLSX bulk ingestion with validation and row limits
- Health endpoint for operations monitoring

## Tech Stack

- Backend: Django, Django REST Framework, scikit-learn, pandas
- Frontend: Next.js 14, React, TypeScript, Tailwind CSS
- Database: SQLite (default), easy to migrate to PostgreSQL

## Project Structure

- student_performance_analysis/ -> active Django project settings and URL config
- students/ -> models, API views, serializers, ML pipeline, tests
- frontend/ -> production dashboard (app router)
- DEPLOYMENT.md -> deployment checklist and runbook

## How Prediction Works

When a new student is added with marks left empty, EduPredict predicts marks automatically.

### Training data policy

- Only records with manual marks are used as ground-truth labels.
- Predicted rows are tracked separately and excluded from label training to avoid model drift.

### Repeated student logic

For repeated entries of the same student name, the model derives historical context features such as:

- prior mark
- prior previous_score
- previous_score delta from last entry
- gap between current previous_score and prior mark

This means if student X had a prior predicted score and is added again with a new previous score, the model uses that prior context while retraining and predicting.

### Automatic retraining triggers

Retraining and prediction run automatically after:

- creating a student
- updating a student
- deleting a student
- uploading a validated data file

## Local Development

## 1) Backend setup

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

API runs on: http://localhost:8000

## 2) Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Dashboard runs on: http://localhost:3000

## Environment Configuration

Copy and configure:

- .env.example -> .env
- frontend/.env.example -> frontend/.env.local

Important variables:

- DJANGO_SECRET_KEY
- DJANGO_DEBUG
- DJANGO_ALLOWED_HOSTS
- DJANGO_CORS_ALLOWED_ORIGINS
- DJANGO_CSRF_TRUSTED_ORIGINS
- EDUPREDICT_REQUIRE_AUTH_FOR_WRITE
- EDUPREDICT_MAX_UPLOAD_ROWS
- NEXT_PUBLIC_API_BASE_URL

## API Overview

Base URL: /api/

- GET /api/ -> API root
- GET /api/health/ -> health check
- GET /api/students-list/ -> paginated students list
- GET /api/students-summary/ -> analytics summary
- POST /api/students/ -> add student
- PATCH /api/students/{id}/ -> update student
- DELETE /api/students/{id}/ -> delete student
- POST /api/upload-file/ -> bulk upload CSV/XLS/XLSX

## Quality Checks

Backend:

```bash
python manage.py check
python manage.py test
```

Frontend:

```bash
cd frontend
npx tsc --noEmit
npm run build
```

## Production Deployment

See DEPLOYMENT.md for a full production checklist, security hardening, and runtime commands.

## Notes

- The active Django settings module is student_performance_analysis.settings.
- SQLite is suitable for development; production schools should use PostgreSQL with managed backups.
