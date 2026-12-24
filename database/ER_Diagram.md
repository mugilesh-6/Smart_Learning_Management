# Entity-Relationship Diagram

This document illustrates the normalized PostgreSQL schema (3NF) for the **Smart Learning Management & Skill Recommendation Platform**.

## Mermaid ER Diagram

```mermaid
erDiagram
    JOB_ROLES ||--o{ LEARNERS : "targeted by (target_role_id)"
    JOB_ROLES ||--o{ ROLE_SKILLS : "requires"
    SKILLS    ||--o{ ROLE_SKILLS : "required by"

    LEARNERS  ||--o{ LEARNER_SKILLS : "possesses"
    SKILLS    ||--o{ LEARNER_SKILLS : "held by"

    COURSES   ||--o{ COURSE_SKILLS : "teaches"
    SKILLS    ||--o{ COURSE_SKILLS : "taught in"

    LEARNERS  ||--o{ ENROLLMENTS : "enrolls in"
    COURSES   ||--o{ ENROLLMENTS : "has"

    COURSES     ||--o{ ASSESSMENTS : "includes"
    ASSESSMENTS ||--o{ ASSESSMENT_RESULTS : "records"
    LEARNERS    ||--o{ ASSESSMENT_RESULTS : "attempts"

    JOB_ROLES {
        int role_id PK
        varchar role_name UK "NOT NULL"
        text description
        timestamptz created_at "NOT NULL"
    }

    SKILLS {
        int skill_id PK
        varchar skill_name UK "NOT NULL"
        text description
        timestamptz created_at "NOT NULL"
    }

    COURSES {
        int course_id PK
        varchar course_name UK "NOT NULL"
        text description
        numeric duration "hours, > 0"
        varchar difficulty_level "Beginner|Intermediate|Advanced"
        timestamptz created_at "NOT NULL"
    }

    LEARNERS {
        int learner_id PK
        varchar name "NOT NULL"
        varchar email UK "NOT NULL, case-insensitive unique"
        text password_hash "NOT NULL, salted hash"
        int target_role_id FK "NULLABLE, ON DELETE SET NULL"
        timestamptz created_at "NOT NULL"
        timestamptz updated_at "NOT NULL"
    }

    LEARNER_SKILLS {
        int learner_id PK, FK "ON DELETE CASCADE"
        int skill_id PK, FK "ON DELETE CASCADE"
        smallint proficiency_level "1..5"
        timestamptz updated_at "NOT NULL"
    }

    ROLE_SKILLS {
        int role_id PK, FK "ON DELETE CASCADE"
        int skill_id PK, FK "ON DELETE CASCADE"
        smallint required_level "1..5"
    }

    COURSE_SKILLS {
        int course_id PK, FK "ON DELETE CASCADE"
        int skill_id PK, FK "ON DELETE CASCADE"
    }

    ENROLLMENTS {
        int enrollment_id PK
        int learner_id FK "UK with course_id, ON DELETE CASCADE"
        int course_id FK "UK with learner_id, ON DELETE CASCADE"
        varchar status "enrolled|in_progress|completed|dropped"
        numeric progress_percentage "0.00..100.00"
        timestamptz enrolled_at "NOT NULL"
        timestamptz completed_at "NULL unless completed"
        timestamptz updated_at "NOT NULL"
    }

    ASSESSMENTS {
        int assessment_id PK
        int course_id FK "UK with assessment_name, ON DELETE CASCADE"
        varchar assessment_name "NOT NULL"
        numeric total_marks "> 0"
        timestamptz created_at "NOT NULL"
    }

    ASSESSMENT_RESULTS {
        int result_id PK
        int assessment_id FK "ON DELETE CASCADE"
        int learner_id FK "ON DELETE CASCADE"
        numeric score ">= 0 and <= total_marks (trigger)"
        timestamptz attempted_at "NOT NULL"
    }
```

## Relationships & Cardinality Summary

| Relationship | Cardinality | Implementation | Delete Behavior |
|---|---|---|---|
| `job_roles` → `learners` | 1 : 0..N | `learners.target_role_id` (nullable FK) | `ON DELETE SET NULL` (preserves learner accounts) |
| `learners` ↔ `skills` | M : N | `learner_skills` (`PK: learner_id, skill_id`) | `ON DELETE CASCADE` |
| `job_roles` ↔ `skills` | M : N | `role_skills` (`PK: role_id, skill_id`) | `ON DELETE CASCADE` |
| `courses` ↔ `skills` | M : N | `course_skills` (`PK: course_id, skill_id`) | `ON DELETE CASCADE` |
| `learners` ↔ `courses` | M : N (with attributes) | `enrollments` (`UNIQUE: learner_id, course_id`) | `ON DELETE CASCADE` |
| `courses` → `assessments` | 1 : 0..N | `assessments.course_id` (`UNIQUE: course_id, assessment_name`) | `ON DELETE CASCADE` |
| `assessments` → `assessment_results` | 1 : 0..N | `assessment_results.assessment_id` | `ON DELETE CASCADE` |
| `learners` → `assessment_results` | 1 : 0..N | `assessment_results.learner_id` | `ON DELETE CASCADE` |

## Normalization & Design Notes

- **Third Normal Form (3NF):** Skills, job roles, and courses are stored once in master tables and linked via junction tables (`learner_skills`, `role_skills`, `course_skills`), eliminating repeating groups and update anomalies.
- **Multiple Assessment Attempts:** `assessment_results` uses a surrogate `result_id` primary key instead of `(assessment_id, learner_id)` so learners can retake assessments and preserve full attempt history via `attempted_at`.
- **Single Enrollment Record per Course:** `enrollments` enforces `UNIQUE (learner_id, course_id)` so progress and completion state for a learner–course pair live in one canonical row.
- **Skill Scale (1–5):** Both `learner_skills.proficiency_level` and `role_skills.required_level` share a `1..5` numeric scale (`1` Beginner, `2` Elementary, `3` Intermediate, `4` Advanced, `5` Expert) so skill gaps compute directly as `required_level - COALESCE(proficiency_level, 0)`.
- **Cross-Table Score Integrity:** PostgreSQL `CHECK` constraints enforce `score >= 0` and `total_marks > 0`, while triggers (`trg_validate_assessment_score` and `trg_prevent_total_marks_below_scores`) enforce `score <= assessments.total_marks` in both directions.

