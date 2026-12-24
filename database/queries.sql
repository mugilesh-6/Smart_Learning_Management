-- =============================================================================
-- Smart Learning Management & Skill Recommendation Platform
-- File: database/queries.sql
-- Purpose: Ready-to-use PostgreSQL queries for backend API integration,
--          reporting, and skill-based course recommendations.
-- Note: Never select password_hash in profile or API response queries.
-- =============================================================================

-- =============================================================================
-- 1. LEARNER PROFILES
-- =============================================================================

-- 1a. Retrieve all learner profiles with target role and activity summary.
SELECT
    l.learner_id,
    l.name,
    l.email,
    jr.role_name AS target_role,
    COUNT(DISTINCT ls.skill_id) AS skills_count,
    COUNT(DISTINCT e.enrollment_id) AS enrollments_count,
    l.created_at,
    l.updated_at
FROM learners l
LEFT JOIN job_roles jr      ON jr.role_id = l.target_role_id
LEFT JOIN learner_skills ls ON ls.learner_id = l.learner_id
LEFT JOIN enrollments e     ON e.learner_id = l.learner_id
GROUP BY l.learner_id, l.name, l.email, jr.role_name, l.created_at, l.updated_at
ORDER BY l.learner_id;

-- 1b. Retrieve a single learner profile by email (case-insensitive; uses uq_learners_email_lower).
SELECT
    l.learner_id,
    l.name,
    l.email,
    l.target_role_id,
    jr.role_name AS target_role,
    jr.description AS target_role_description,
    l.created_at,
    l.updated_at
FROM learners l
LEFT JOIN job_roles jr ON jr.role_id = l.target_role_id
WHERE lower(l.email) = lower('aarav.sharma@example.com');


-- =============================================================================
-- 2. LEARNER SKILLS
-- =============================================================================

-- 2a. Display all skills held by a specific learner with proficiency labels.
SELECT
    l.learner_id,
    l.name AS learner_name,
    s.skill_id,
    s.skill_name,
    ls.proficiency_level,
    CASE ls.proficiency_level
        WHEN 1 THEN 'Beginner'
        WHEN 2 THEN 'Elementary'
        WHEN 3 THEN 'Intermediate'
        WHEN 4 THEN 'Advanced'
        WHEN 5 THEN 'Expert'
    END AS proficiency_label,
    ls.updated_at
FROM learner_skills ls
JOIN learners l ON l.learner_id = ls.learner_id
JOIN skills s   ON s.skill_id = ls.skill_id
WHERE lower(l.email) = lower('aarav.sharma@example.com')
ORDER BY ls.proficiency_level DESC, s.skill_name;

-- 2b. Display all learners and their skills (roster view).
SELECT
    l.learner_id,
    l.name AS learner_name,
    s.skill_name,
    ls.proficiency_level
FROM learners l
JOIN learner_skills ls ON ls.learner_id = l.learner_id
JOIN skills s          ON s.skill_id = ls.skill_id
ORDER BY l.name, ls.proficiency_level DESC, s.skill_name;


-- =============================================================================
-- 3. REQUIRED SKILLS FOR A JOB ROLE
-- =============================================================================

-- 3a. List required skills for a given job role.
SELECT
    jr.role_id,
    jr.role_name,
    s.skill_id,
    s.skill_name,
    rs.required_level,
    CASE rs.required_level
        WHEN 1 THEN 'Beginner'
        WHEN 2 THEN 'Elementary'
        WHEN 3 THEN 'Intermediate'
        WHEN 4 THEN 'Advanced'
        WHEN 5 THEN 'Expert'
    END AS required_level_label
FROM job_roles jr
JOIN role_skills rs ON rs.role_id = jr.role_id
JOIN skills s       ON s.skill_id = rs.skill_id
WHERE jr.role_name = 'Backend Developer'
ORDER BY rs.required_level DESC, s.skill_name;

-- 3b. List all job roles with their total required skill count and skill list.
SELECT
    jr.role_id,
    jr.role_name,
    COUNT(rs.skill_id) AS required_skills_count,
    STRING_AGG(s.skill_name || ' (L' || rs.required_level || ')', ', ' ORDER BY rs.required_level DESC, s.skill_name) AS required_skills
FROM job_roles jr
LEFT JOIN role_skills rs ON rs.role_id = jr.role_id
LEFT JOIN skills s       ON s.skill_id = rs.skill_id
GROUP BY jr.role_id, jr.role_name
ORDER BY jr.role_name;


-- =============================================================================
-- 4. ENROLLED COURSES
-- =============================================================================

-- 4a. Retrieve all enrolled courses for a specific learner (including skills taught).
SELECT
    e.enrollment_id,
    l.name AS learner_name,
    c.course_id,
    c.course_name,
    c.difficulty_level,
    c.duration AS duration_hours,
    e.status,
    e.progress_percentage,
    e.enrolled_at,
    e.completed_at,
    COALESCE(
        STRING_AGG(s.skill_name, ', ' ORDER BY s.skill_name),
        'None'
    ) AS skills_taught
FROM enrollments e
JOIN learners l          ON l.learner_id = e.learner_id
JOIN courses c           ON c.course_id = e.course_id
LEFT JOIN course_skills cs ON cs.course_id = c.course_id
LEFT JOIN skills s         ON s.skill_id = cs.skill_id
WHERE lower(l.email) = lower('priya.nair@example.com')
GROUP BY
    e.enrollment_id, l.name, c.course_id, c.course_name,
    c.difficulty_level, c.duration, e.status,
    e.progress_percentage, e.enrolled_at, e.completed_at
ORDER BY e.enrolled_at DESC;

-- 4b. Retrieve active (enrolled / in_progress) courses across all learners.
SELECT
    l.name AS learner_name,
    c.course_name,
    e.status,
    e.progress_percentage,
    e.enrolled_at
FROM enrollments e
JOIN learners l ON l.learner_id = e.learner_id
JOIN courses c  ON c.course_id = e.course_id
WHERE e.status IN ('enrolled', 'in_progress')
ORDER BY l.name, e.progress_percentage DESC;


-- =============================================================================
-- 5. COURSE PROGRESS
-- =============================================================================

-- 5a. Check course progress for every learner with completion duration.
SELECT
    l.learner_id,
    l.name AS learner_name,
    c.course_name,
    e.status,
    e.progress_percentage,
    e.enrolled_at,
    e.completed_at,
    CASE
        WHEN e.completed_at IS NOT NULL
            THEN ROUND((EXTRACT(EPOCH FROM (e.completed_at - e.enrolled_at)) / 86400.0)::numeric, 1)
        ELSE NULL
    END AS days_to_complete
FROM enrollments e
JOIN learners l ON l.learner_id = e.learner_id
JOIN courses c  ON c.course_id = e.course_id
ORDER BY l.name, e.status, e.progress_percentage DESC;

-- 5b. Course-level progress and completion rate summary (admin analytics).
SELECT
    c.course_id,
    c.course_name,
    c.difficulty_level,
    COUNT(e.enrollment_id) AS total_enrollments,
    COUNT(e.enrollment_id) FILTER (WHERE e.status = 'completed') AS completed_count,
    COUNT(e.enrollment_id) FILTER (WHERE e.status = 'in_progress') AS in_progress_count,
    COUNT(e.enrollment_id) FILTER (WHERE e.status = 'enrolled') AS not_started_count,
    COUNT(e.enrollment_id) FILTER (WHERE e.status = 'dropped') AS dropped_count,
    ROUND(COALESCE(AVG(e.progress_percentage), 0), 2) AS avg_progress_pct,
    ROUND(
        100.0 * COUNT(e.enrollment_id) FILTER (WHERE e.status = 'completed')
        / NULLIF(COUNT(e.enrollment_id), 0),
        2
    ) AS completion_rate_pct
FROM courses c
LEFT JOIN enrollments e ON e.course_id = c.course_id
GROUP BY c.course_id, c.course_name, c.difficulty_level
ORDER BY total_enrollments DESC, c.course_name;


-- =============================================================================
-- 6. ASSESSMENT SCORES
-- =============================================================================

-- 6a. Retrieve all assessment attempts and percentage scores for a learner.
SELECT
    ar.result_id,
    l.name AS learner_name,
    c.course_name,
    a.assessment_name,
    ar.score,
    a.total_marks,
    ROUND((ar.score / a.total_marks) * 100.0, 2) AS score_percentage,
    ar.attempted_at
FROM assessment_results ar
JOIN assessments a ON a.assessment_id = ar.assessment_id
JOIN courses c     ON c.course_id = a.course_id
JOIN learners l    ON l.learner_id = ar.learner_id
WHERE lower(l.email) = lower('aarav.sharma@example.com')
ORDER BY ar.attempted_at DESC;

-- 6b. Retrieve each learner's best score per assessment (handles multiple retakes).
SELECT DISTINCT ON (ar.learner_id, ar.assessment_id)
    l.name AS learner_name,
    c.course_name,
    a.assessment_name,
    ar.score AS best_score,
    a.total_marks,
    ROUND((ar.score / a.total_marks) * 100.0, 2) AS best_percentage,
    ar.attempted_at
FROM assessment_results ar
JOIN assessments a ON a.assessment_id = ar.assessment_id
JOIN courses c     ON c.course_id = a.course_id
JOIN learners l    ON l.learner_id = ar.learner_id
ORDER BY ar.learner_id, ar.assessment_id, ar.score DESC, ar.attempted_at DESC;

-- 6c. Assessment-level performance summary (attempts, avg, min, max).
SELECT
    c.course_name,
    a.assessment_id,
    a.assessment_name,
    a.total_marks,
    COUNT(ar.result_id) AS total_attempts,
    COUNT(DISTINCT ar.learner_id) AS unique_learners,
    ROUND(AVG(ar.score), 2) AS avg_score,
    ROUND(AVG((ar.score / a.total_marks) * 100.0), 2) AS avg_percentage,
    MIN(ar.score) AS min_score,
    MAX(ar.score) AS max_score
FROM assessments a
JOIN courses c               ON c.course_id = a.course_id
LEFT JOIN assessment_results ar ON ar.assessment_id = a.assessment_id
GROUP BY c.course_name, a.assessment_id, a.assessment_name, a.total_marks
ORDER BY c.course_name, a.assessment_name;


-- =============================================================================
-- 7. BONUS: SKILL-GAP ANALYSIS & COURSE RECOMMENDATION QUERIES
-- =============================================================================

-- 7a. Skill-gap report comparing a learner's current skills against their target role.
SELECT
    l.name AS learner_name,
    jr.role_name AS target_role,
    s.skill_name,
    rs.required_level,
    COALESCE(ls.proficiency_level, 0) AS current_level,
    GREATEST(rs.required_level - COALESCE(ls.proficiency_level, 0), 0) AS skill_gap,
    CASE
        WHEN COALESCE(ls.proficiency_level, 0) >= rs.required_level THEN 'Met'
        WHEN ls.proficiency_level IS NULL THEN 'Missing'
        ELSE 'Needs Improvement'
    END AS status
FROM learners l
JOIN job_roles jr           ON jr.role_id = l.target_role_id
JOIN role_skills rs         ON rs.role_id = jr.role_id
JOIN skills s               ON s.skill_id = rs.skill_id
LEFT JOIN learner_skills ls ON ls.learner_id = l.learner_id
                           AND ls.skill_id = rs.skill_id
WHERE lower(l.email) = lower('aarav.sharma@example.com')
ORDER BY skill_gap DESC, rs.required_level DESC, s.skill_name;

-- 7b. Recommend courses that bridge a learner's skill gaps
--     (excludes courses already completed or actively enrolled).
WITH skill_gaps AS (
    SELECT
        l.learner_id,
        rs.skill_id,
        s.skill_name,
        (rs.required_level - COALESCE(ls.proficiency_level, 0)) AS gap
    FROM learners l
    JOIN role_skills rs         ON rs.role_id = l.target_role_id
    JOIN skills s               ON s.skill_id = rs.skill_id
    LEFT JOIN learner_skills ls ON ls.learner_id = l.learner_id
                               AND ls.skill_id = rs.skill_id
    WHERE lower(l.email) = lower('aarav.sharma@example.com')
      AND COALESCE(ls.proficiency_level, 0) < rs.required_level
)
SELECT
    c.course_id,
    c.course_name,
    c.difficulty_level,
    c.duration AS duration_hours,
    COUNT(DISTINCT sg.skill_id) AS gaps_addressed_count,
    SUM(sg.gap) AS total_gap_points_covered,
    STRING_AGG(sg.skill_name, ', ' ORDER BY sg.gap DESC, sg.skill_name) AS addressed_skills
FROM skill_gaps sg
JOIN course_skills cs ON cs.skill_id = sg.skill_id
JOIN courses c        ON c.course_id = cs.course_id
LEFT JOIN enrollments e
       ON e.course_id = c.course_id
      AND e.learner_id = sg.learner_id
WHERE e.enrollment_id IS NULL
   OR e.status = 'dropped'
GROUP BY c.course_id, c.course_name, c.difficulty_level, c.duration
ORDER BY total_gap_points_covered DESC, gaps_addressed_count DESC, c.duration ASC;

-- 7c. Overall target-role readiness percentage for every learner with a target role.
SELECT
    l.learner_id,
    l.name AS learner_name,
    jr.role_name AS target_role,
    COUNT(rs.skill_id) AS required_skills,
    COUNT(rs.skill_id) FILTER (
        WHERE COALESCE(ls.proficiency_level, 0) >= rs.required_level
    ) AS skills_met,
    ROUND(
        100.0 * SUM(LEAST(COALESCE(ls.proficiency_level, 0), rs.required_level))
        / NULLIF(SUM(rs.required_level), 0),
        2
    ) AS weighted_readiness_pct
FROM learners l
JOIN job_roles jr           ON jr.role_id = l.target_role_id
JOIN role_skills rs         ON rs.role_id = jr.role_id
LEFT JOIN learner_skills ls ON ls.learner_id = l.learner_id
                           AND ls.skill_id = rs.skill_id
GROUP BY l.learner_id, l.name, jr.role_name
ORDER BY weighted_readiness_pct DESC, l.name;

