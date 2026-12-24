# Smart Learning Management & Skill Recommendation Platform — Database Module

Normalized PostgreSQL (12+) database module storing learner profiles, skills, job-role requirements, courses, enrollments, assessments, and learning progress.

## Folder Structure

```text
database/
├── schema.sql      # Normalized 10-table schema, constraints, triggers, indexes, comments
├── seed.sql        # Idempotent realistic sample dataset across all 10 tables
├── queries.sql     # Ready-to-use API, reporting, and skill-recommendation queries
├── ER_Diagram.md   # Mermaid ER diagram, cardinalities, and normalization notes
└── README.md       # Setup, population, verification, and integration guide
```

## Prerequisites

- **PostgreSQL 12+** (tested design for PostgreSQL 12–17)
- `psql` CLI (or pgAdmin / DBeaver / DataGrip)

## Quick Start: Create and Populate the Database

### 1. Create the database

```bash
createdb -U postgres smart_learning_platform
```

Or inside `psql`:

```sql
CREATE DATABASE smart_learning_platform;
```

### 2. Apply the schema

```bash
psql -U postgres -d smart_learning_platform -v ON_ERROR_STOP=1 -f database/schema.sql
```

### 3. Populate sample data

```bash
psql -U postgres -d smart_learning_platform -v ON_ERROR_STOP=1 -f database/seed.sql
```

> `seed.sql` uses natural-key lookups and conflict guards, so it is safe to re-run without duplicating records or desynchronizing identity sequences.

### 4. Run sample queries

```bash
psql -U postgres -d smart_learning_platform -f database/queries.sql
```

### 5. Reset (development only)

To wipe and rebuild from scratch:

```bash
psql -U postgres -d smart_learning_platform -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
psql -U postgres -d smart_learning_platform -v ON_ERROR_STOP=1 -f database/schema.sql
psql -U postgres -d smart_learning_platform -v ON_ERROR_STOP=1 -f database/seed.sql
```

## Schema Overview (10 Tables)

| Table | Purpose | Key Constraints |
|---|---|---|
| `job_roles` | Target career roles | `PK (role_id)`, `UNIQUE (role_name)` |
| `skills` | Master skill catalog | `PK (skill_id)`, `UNIQUE (skill_name)` |
| `courses` | Course catalog (`duration` in hours) | `PK (course_id)`, `UNIQUE (course_name)`, `duration > 0`, difficulty enum CHECK |
| `learners` | Learner profiles and optional target role | `PK (learner_id)`, `UNIQUE (email)`, case-insensitive unique index on `lower(email)`, `FK target_role_id` (`ON DELETE SET NULL`), hash length/format CHECK |
| `learner_skills` | M:N learner ↔ skill mapping | `PK (learner_id, skill_id)`, `proficiency_level BETWEEN 1 AND 5` |
| `role_skills` | M:N role ↔ required skill mapping | `PK (role_id, skill_id)`, `required_level BETWEEN 1 AND 5` |
| `course_skills` | M:N course ↔ taught skill mapping | `PK (course_id, skill_id)` |
| `enrollments` | Learner course enrollment & progress | `PK (enrollment_id)`, `UNIQUE (learner_id, course_id)`, `progress_percentage BETWEEN 0 AND 100`, completion consistency CHECK |
| `assessments` | Graded quizzes/labs/exams per course | `PK (assessment_id)`, `UNIQUE (course_id, assessment_name)`, `total_marks > 0` |
| `assessment_results` | Learner attempts & scores (supports retakes) | `PK (result_id)`, `score >= 0`, trigger enforces `score <= assessments.total_marks` |

### Skill Level Scale (1–5)

| Level | Meaning |
|---|---|
| `1` | Beginner (basic familiarity, guided usage) |
| `2` | Elementary (fundamentals understood, simple tasks) |
| `3` | Intermediate (independent day-to-day application) |
| `4` | Advanced (complex problem solving, optimization) |
| `5` | Expert (architecture, mentoring, deep mastery) |

### Triggers

- `trg_learners_set_updated_at`, `trg_learner_skills_set_updated_at`, `trg_enrollments_set_updated_at`: automatically update `updated_at` to `CURRENT_TIMESTAMP` on `UPDATE`.
- `trg_validate_assessment_score`: enforces `assessment_results.score <= assessments.total_marks` on insert/update (raises SQLSTATE `23514` `check_violation`).
- `trg_prevent_total_marks_below_scores`: prevents reducing `assessments.total_marks` below any existing recorded score (raises SQLSTATE `23514`).

## Sample Dataset Summary (`seed.sql`)

- **5** job roles (`Backend Developer`, `Full Stack Developer`, `Data Analyst`, `Machine Learning Engineer`, `DevOps Engineer`)
- **14** skills
- **10** courses (Beginner, Intermediate, Advanced)
- **8** learners (including 1 learner with `NULL` `target_role_id`)
- **28** `role_skills`, **22** `course_skills`, **30** `learner_skills`
- **18** `enrollments` (covering `enrolled`, `in_progress`, `completed`, and `dropped`)
- **15** `assessments` and **20** `assessment_results` (including retakes and a perfect score)

## Security & Backend Integration Notes

1. **Passwords:** Always hash passwords in the backend using **Argon2id** or **bcrypt** before inserting into `learners.password_hash`. A `CHECK` constraint rejects empty, whitespace-containing, or short (< 50 char) values. Never select `password_hash` in profile/API queries.
2. **Email Normalization:** Normalize emails with `trim().toLowerCase()` in the backend. A unique index on `lower(email)` prevents case-variant duplicates at the database layer.
3. **Updating Enrollment Completion:** When completing a course, update `status = 'completed'`, `progress_percentage = 100.00`, and `completed_at = CURRENT_TIMESTAMP` in a single `UPDATE` statement to satisfy `chk_enrollments_completion_consistency`.
4. **Parameterized Queries:** Replace literal sample values in `queries.sql` (such as `'aarav.sharma@example.com'` or `'Backend Developer'`) with bound parameters (`$1`, `$2`, ...) in backend code to prevent SQL injection.
5. **Multiple Assessment Attempts:** `assessment_results` records every attempt. Use query `6b` (`DISTINCT ON ... ORDER BY score DESC`) in `queries.sql` to fetch each learner's best score per assessment.

## Verification Checklist (Run in PostgreSQL)

After running `schema.sql` and `seed.sql`, verify row counts and constraints:

```sql
-- Check row counts across all 10 tables
SELECT 'job_roles'          AS table_name, COUNT(*) AS row_count FROM job_roles
UNION ALL SELECT 'skills',             COUNT(*) FROM skills
UNION ALL SELECT 'courses',            COUNT(*) FROM courses
UNION ALL SELECT 'learners',           COUNT(*) FROM learners
UNION ALL SELECT 'learner_skills',     COUNT(*) FROM learner_skills
UNION ALL SELECT 'role_skills',        COUNT(*) FROM role_skills
UNION ALL SELECT 'course_skills',      COUNT(*) FROM course_skills
UNION ALL SELECT 'enrollments',        COUNT(*) FROM enrollments
UNION ALL SELECT 'assessments',        COUNT(*) FROM assessments
UNION ALL SELECT 'assessment_results', COUNT(*) FROM assessment_results;
```

Expected counts: `5`, `14`, `10`, `8`, `30`, `28`, `22`, `18`, `15`, `20`.

Negative constraint tests (each should fail with a PostgreSQL constraint error):

```sql
-- Duplicate email (case-insensitive) -> unique violation (23505)
INSERT INTO learners (name, email, password_hash)
VALUES ('Dup User', 'AARAV.SHARMA@EXAMPLE.COM', '$2b$12$A1b2C3d4E5f6G7h8I9j0K.L1m2N3o4P5q6R7s8T9u0V1w2X3y4Z5a');

-- Plain-text password -> check violation (23514)
INSERT INTO learners (name, email, password_hash)
VALUES ('Plain User', 'plain@example.com', 'password123');

-- Progress out of range -> check violation (23514)
INSERT INTO enrollments (learner_id, course_id, status, progress_percentage)
VALUES (1, 1, 'in_progress', 120.00);

-- Score above total_marks -> trigger check violation (23514)
INSERT INTO assessment_results (assessment_id, learner_id, score)
VALUES (1, 1, 999.00);
```

