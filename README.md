# Smart Learning Management API

FastAPI backend for the PostgreSQL schema in [`database/schema.sql`](database/schema.sql). It implements learner authentication, profile and skill management, role-based skill-gap analysis, course recommendations, enrollment progress, assessment results, and a combined learner report.

## Requirements

- Python 3.10+
- PostgreSQL 12+
- The database created from `database/schema.sql` and populated as needed with `database/seed.sql`

The schema and seed scripts remain the source of truth. The API does not create or alter database tables at startup.

## Run locally

From the repository root in PowerShell:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` to match your PostgreSQL connection and replace `JWT_SECRET_KEY` with a random value of at least 32 characters. Then start the API:

```powershell
uvicorn app.main:app --reload
```

Interactive API documentation is available at `http://localhost:8000/docs`; health check: `http://localhost:8000/api/health`.

`DATABASE_URL` uses SQLAlchemy's `postgresql+psycopg` format. For example:

```text
postgresql+psycopg://postgres:your-password@localhost:5432/smart_learning_platform
```

## API outline

All routes use the `/api` prefix. Protected routes require `Authorization: Bearer <access_token>`.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login` |
| Catalog | `GET /roles`, `GET /roles/{id}`, `GET /skills`, `GET /courses`, `GET /courses/{id}`, `GET /courses/{id}/assessments` |
| Learner | `GET/PATCH /learners/me`, `GET /learners/me/skills`, `PUT/DELETE /learners/me/skills/{skill_id}` |
| Recommendations | `GET /learners/me/skill-gaps`, `GET /learners/me/recommendations`, `GET /learners/me/report` |
| Progress | `GET/POST /learners/me/enrollments`, `PATCH /learners/me/enrollments/{id}` |
| Assessments | `POST /assessments/{id}/results`, `GET /learners/me/assessment-results` |

Registration and login accept JSON. Passwords are hashed with Argon2id before storage. Learner responses never include password hashes. A completed enrollment is saved with 100% progress and a completion timestamp to satisfy the database constraints. Course recommendations cover unmet role skills and exclude courses already enrolled in or completed; dropped courses can be re-enrolled.

The database contains only learner accounts, so this backend intentionally exposes catalog data as read-only and does not invent trainer/admin permissions.

## Tests

Install test dependencies and run the API tests:

```powershell
pip install -r requirements-dev.txt
pytest
```

The tests use an isolated in-memory SQLite database; no PostgreSQL server is needed to run them. The application itself uses PostgreSQL through Psycopg.
