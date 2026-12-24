import os
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-with-more-than-32-characters")

from app.database import Base, get_db
from app.main import app
from app.models import Course, CourseSkill, JobRole, RoleSkill, Skill


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite+pysqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)

    def override_get_db():
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with session_factory() as session:
        role = JobRole(role_name="Data Analyst", description="Analyze data")
        sql = Skill(skill_name="SQL")
        statistics = Skill(skill_name="Statistics")
        power_bi = Skill(skill_name="Power BI")
        session.add_all([role, sql, statistics, power_bi])
        session.flush()
        stats_course = Course(
            course_name="Applied Statistics",
            description="Statistics foundations",
            duration=Decimal("12.00"),
            difficulty_level="Beginner",
        )
        bi_course = Course(
            course_name="Power BI Basics",
            description="Build dashboards",
            duration=Decimal("8.00"),
            difficulty_level="Beginner",
        )
        session.add_all([stats_course, bi_course])
        session.flush()
        session.add_all(
            [
                RoleSkill(role_id=role.role_id, skill_id=sql.skill_id, required_level=4),
                RoleSkill(role_id=role.role_id, skill_id=statistics.skill_id, required_level=4),
                RoleSkill(role_id=role.role_id, skill_id=power_bi.skill_id, required_level=3),
                CourseSkill(course_id=stats_course.course_id, skill_id=statistics.skill_id),
                CourseSkill(course_id=bi_course.course_id, skill_id=power_bi.skill_id),
            ]
        )
        session.commit()
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()


def register(client: TestClient, email: str = "learner@example.com") -> tuple[dict, str]:
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Test Learner",
            "email": email,
            "password": "correct horse battery staple",
            "target_role_id": 1,
        },
    )
    assert response.status_code == 201
    data = response.json()
    return data["learner"], data["access_token"]


def test_registration_normalizes_email_and_returns_no_password_hash(client: TestClient):
    learner, token = register(client, " Learner@Example.com ")
    assert learner["email"] == "learner@example.com"
    assert "password_hash" not in learner
    login_response = client.post(
        "/api/auth/login",
        json={"email": "LEARNER@example.com", "password": "correct horse battery staple"},
    )
    assert login_response.status_code == 200
    assert login_response.json()["learner"]["learner_id"] == learner["learner_id"]
    invalid_login = client.post(
        "/api/auth/login",
        json={"email": "learner@example.com", "password": "incorrect password"},
    )
    assert invalid_login.status_code == 401
    assert client.get(
        "/api/learners/me", headers={"Authorization": f"Bearer {token}"}
    ).status_code == 200


def test_duplicate_email_is_case_insensitive_and_private_routes_require_auth(
    client: TestClient,
):
    register(client)
    duplicate = client.post(
        "/api/auth/register",
        json={"name": "Another", "email": "LEARNER@example.com", "password": "password123"},
    )
    assert duplicate.status_code == 409
    assert client.get("/api/learners/me").status_code == 401


def test_skill_gaps_and_course_recommendations_reflect_proficiency(client: TestClient):
    _, token = register(client)
    headers = {"Authorization": f"Bearer {token}"}
    skill_response = client.put(
        "/api/learners/me/skills/1",
        headers=headers,
        json={"proficiency_level": 4},
    )
    assert skill_response.status_code == 200

    gaps = client.get("/api/learners/me/skill-gaps", headers=headers).json()
    assert [(gap["skill_name"], gap["gap"], gap["status"]) for gap in gaps] == [
        ("SQL", 0, "Met"),
        ("Statistics", 4, "Missing"),
        ("Power BI", 3, "Missing"),
    ]
    recommendations = client.get("/api/learners/me/recommendations", headers=headers).json()
    assert [course["course_name"] for course in recommendations] == [
        "Applied Statistics",
        "Power BI Basics",
    ]


def test_enrollment_progress_and_report_are_consistent(client: TestClient):
    _, token = register(client)
    headers = {"Authorization": f"Bearer {token}"}
    enrolled = client.post(
        "/api/learners/me/enrollments", headers=headers, json={"course_id": 1}
    )
    assert enrolled.status_code == 201
    enrollment_id = enrolled.json()["enrollment_id"]

    progress = client.patch(
        f"/api/learners/me/enrollments/{enrollment_id}",
        headers=headers,
        json={"status": "completed"},
    )
    assert progress.status_code == 200
    assert progress.json()["progress_percentage"] == "100.00"
    assert progress.json()["completed_at"] is not None

    report = client.get("/api/learners/me/report", headers=headers)
    assert report.status_code == 200
    assert report.json()["readiness_percentage"] == "0.00"
    assert report.json()["enrollments"][0]["status"] == "completed"
    assert [
        course["course_name"]
        for course in client.get("/api/learners/me/recommendations", headers=headers).json()
    ] == ["Power BI Basics"]


def test_assessment_score_cannot_exceed_total_marks(client: TestClient):
    _, token = register(client)
    headers = {"Authorization": f"Bearer {token}"}
    from app.models import Assessment

    session_generator = app.dependency_overrides[get_db]()
    session = next(session_generator)
    try:
        session.add(
            Assessment(
                course_id=1,
                assessment_name="Final Quiz",
                total_marks=Decimal("20.00"),
            )
        )
        session.commit()
    finally:
        session_generator.close()

    result = client.post(
        "/api/assessments/1/results",
        headers=headers,
        json={"score": 21},
    )
    assert result.status_code == 422
    valid_result = client.post(
        "/api/assessments/1/results",
        headers=headers,
        json={"score": 18},
    )
    assert valid_result.status_code == 201
    assert valid_result.json()["score_percentage"] == "90.00"
