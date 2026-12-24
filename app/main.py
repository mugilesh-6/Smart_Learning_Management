from datetime import datetime, timezone
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.dependencies import CurrentLearner, DatabaseSession
from app.models import (
    Assessment,
    AssessmentResult,
    Course,
    CourseSkill,
    Enrollment,
    JobRole,
    Learner,
    LearnerSkill,
    RoleSkill,
    Skill,
)
from app.schemas import (
    AssessmentOut,
    AssessmentResultCreate,
    AssessmentResultOut,
    CourseDetailOut,
    CourseOut,
    EnrollmentCreate,
    EnrollmentOut,
    EnrollmentPatch,
    LearnerOut,
    LearnerPatch,
    LearnerSkillOut,
    LearningReportOut,
    LoginRequest,
    RecommendationOut,
    RegisterRequest,
    RequiredSkillOut,
    RoleDetailOut,
    RoleOut,
    SkillGapOut,
    SkillLevelInput,
    SkillOut,
    TokenOut,
)
from app.security import create_access_token, hash_password, verify_password

settings = get_settings()
app = FastAPI(
    title="Smart Learning Management API",
    description="Learner profiles, skill-gap analysis, course recommendations, and progress tracking.",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


def learner_output(db: Session, learner: Learner) -> LearnerOut:
    result = LearnerOut.model_validate(learner)
    if learner.target_role_id is not None:
        role = db.get(JobRole, learner.target_role_id)
        result.target_role_name = role.role_name if role else None
    return result


def is_email_conflict(exc: IntegrityError) -> bool:
    constraint = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
    if constraint in {"uq_learners_email", "uq_learners_email_lower"}:
        return True
    message = str(exc.orig).lower()
    return (
        "unique constraint failed: learners.email" in message
        or "uq_learners_email_lower" in message
    )


def get_skill_gaps(db: Session, learner: Learner) -> list[SkillGapOut]:
    if learner.target_role_id is None:
        return []
    rows = db.execute(
        select(
            Skill.skill_id,
            Skill.skill_name,
            RoleSkill.required_level,
            LearnerSkill.proficiency_level,
        )
        .join(RoleSkill, RoleSkill.skill_id == Skill.skill_id)
        .outerjoin(
            LearnerSkill,
            (LearnerSkill.skill_id == Skill.skill_id)
            & (LearnerSkill.learner_id == learner.learner_id),
        )
        .where(RoleSkill.role_id == learner.target_role_id)
        .order_by(RoleSkill.required_level.desc(), Skill.skill_name)
    ).all()
    gaps = []
    for skill_id, skill_name, required_level, proficiency_level in rows:
        current_level = proficiency_level or 0
        gap = max(required_level - current_level, 0)
        gap_status = (
            "Met" if gap == 0 else "Missing" if proficiency_level is None else "Needs Improvement"
        )
        gaps.append(
            SkillGapOut(
                skill_id=skill_id,
                skill_name=skill_name,
                required_level=required_level,
                current_level=current_level,
                gap=gap,
                status=gap_status,
            )
        )
    return gaps


@dataclass
class RecommendationAccumulator:
    course: Course
    skills: list[str] = field(default_factory=list)
    gap_points: int = 0


def get_recommendations(
    db: Session, learner: Learner, gaps: list[SkillGapOut] | None = None
) -> list[RecommendationOut]:
    gap_by_skill = {
        gap.skill_id: gap for gap in (gaps if gaps is not None else get_skill_gaps(db, learner))
        if gap.gap > 0
    }
    if not gap_by_skill:
        return []

    enrolled_course_ids = set(
        db.scalars(
            select(Enrollment.course_id).where(
                Enrollment.learner_id == learner.learner_id,
                Enrollment.status != "dropped",
            )
        ).all()
    )
    rows = db.execute(
        select(Course, Skill)
        .join(CourseSkill, CourseSkill.course_id == Course.course_id)
        .join(Skill, Skill.skill_id == CourseSkill.skill_id)
        .where(CourseSkill.skill_id.in_(gap_by_skill))
        .order_by(Course.course_name, Skill.skill_name)
    ).all()

    grouped: dict[int, RecommendationAccumulator] = {}
    for course, skill in rows:
        if course.course_id in enrolled_course_ids:
            continue
        gap = gap_by_skill[skill.skill_id]
        item = grouped.setdefault(course.course_id, RecommendationAccumulator(course=course))
        item.skills.append(skill.skill_name)
        item.gap_points += gap.gap

    recommendations = []
    for item in grouped.values():
        course = item.course
        recommendations.append(
            RecommendationOut(
                course_id=course.course_id,
                course_name=course.course_name,
                description=course.description,
                duration=course.duration,
                difficulty_level=course.difficulty_level,
                gaps_addressed_count=len(item.skills),
                total_gap_points_covered=item.gap_points,
                addressed_skills=item.skills,
            )
        )
    recommendations.sort(
        key=lambda item: (
            -item.total_gap_points_covered,
            -item.gaps_addressed_count,
            item.duration,
        )
    )
    return recommendations


def get_enrollment_outputs(db: Session, learner_id: int) -> list[EnrollmentOut]:
    rows = db.execute(
        select(Enrollment, Course.course_name)
        .join(Course, Course.course_id == Enrollment.course_id)
        .where(Enrollment.learner_id == learner_id)
        .order_by(Enrollment.enrolled_at.desc())
    ).all()
    return [
        EnrollmentOut(
            enrollment_id=enrollment.enrollment_id,
            course_id=enrollment.course_id,
            course_name=course_name,
            status=enrollment.status,
            progress_percentage=enrollment.progress_percentage,
            enrolled_at=enrollment.enrolled_at,
            completed_at=enrollment.completed_at,
            updated_at=enrollment.updated_at,
        )
        for enrollment, course_name in rows
    ]


def get_assessment_result_outputs(db: Session, learner_id: int) -> list[AssessmentResultOut]:
    rows = db.execute(
        select(AssessmentResult, Assessment, Course)
        .join(Assessment, Assessment.assessment_id == AssessmentResult.assessment_id)
        .join(Course, Course.course_id == Assessment.course_id)
        .where(AssessmentResult.learner_id == learner_id)
        .order_by(AssessmentResult.attempted_at.desc())
    ).all()
    return [
        AssessmentResultOut(
            result_id=result.result_id,
            assessment_id=assessment.assessment_id,
            assessment_name=assessment.assessment_name,
            course_id=course.course_id,
            course_name=course.course_name,
            score=result.score,
            total_marks=assessment.total_marks,
            score_percentage=(result.score / assessment.total_marks * Decimal("100")).quantize(
                Decimal("0.01")
            ),
            attempted_at=result.attempted_at,
        )
        for result, assessment, course in rows
    ]


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(
    "/api/auth/register",
    response_model=TokenOut,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: DatabaseSession) -> TokenOut:
    email = str(payload.email).strip().lower()
    if payload.target_role_id is not None and db.get(JobRole, payload.target_role_id) is None:
        raise HTTPException(status_code=404, detail="Target role not found")
    learner = Learner(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        target_role_id=payload.target_role_id,
    )
    if not learner.name:
        raise HTTPException(status_code=422, detail="Name must not be blank")
    db.add(learner)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if is_email_conflict(exc):
            raise HTTPException(
                status_code=409, detail="An account with that email already exists"
            ) from exc
        raise
    db.refresh(learner)
    return TokenOut(
        access_token=create_access_token(learner.learner_id),
        learner=learner_output(db, learner),
    )


@app.post("/api/auth/login", response_model=TokenOut)
def login(payload: LoginRequest, db: DatabaseSession) -> TokenOut:
    learner = db.scalar(
        select(Learner).where(Learner.email == str(payload.email).strip().lower())
    )
    if learner is None or not verify_password(payload.password, learner.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TokenOut(
        access_token=create_access_token(learner.learner_id),
        learner=learner_output(db, learner),
    )


@app.get("/api/roles", response_model=list[RoleOut])
def list_roles(
    db: DatabaseSession,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[JobRole]:
    return list(
        db.scalars(select(JobRole).order_by(JobRole.role_name).offset(offset).limit(limit)).all()
    )


@app.get("/api/roles/{role_id}", response_model=RoleDetailOut)
def role_detail(role_id: int, db: DatabaseSession) -> RoleDetailOut:
    role = db.get(JobRole, role_id)
    if role is None:
        raise HTTPException(status_code=404, detail="Job role not found")
    skills = db.execute(
        select(Skill, RoleSkill.required_level)
        .join(RoleSkill, RoleSkill.skill_id == Skill.skill_id)
        .where(RoleSkill.role_id == role_id)
        .order_by(RoleSkill.required_level.desc(), Skill.skill_name)
    ).all()
    return RoleDetailOut(
        role_id=role.role_id,
        role_name=role.role_name,
        description=role.description,
        required_skills=[
            RequiredSkillOut(
                skill_id=skill.skill_id,
                skill_name=skill.skill_name,
                description=skill.description,
                required_level=required_level,
            )
            for skill, required_level in skills
        ],
    )


@app.get("/api/skills", response_model=list[SkillOut])
def list_skills(
    db: DatabaseSession,
    search: str | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[Skill]:
    query = select(Skill).order_by(Skill.skill_name)
    if search and search.strip():
        query = query.where(Skill.skill_name.ilike(f"%{search.strip()}%"))
    return list(db.scalars(query.offset(offset).limit(limit)).all())


@app.get("/api/courses", response_model=list[CourseOut])
def list_courses(
    db: DatabaseSession,
    difficulty_level: str | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[Course]:
    query = select(Course).order_by(Course.course_name)
    if difficulty_level is not None:
        query = query.where(Course.difficulty_level == difficulty_level)
    return list(db.scalars(query.offset(offset).limit(limit)).all())


@app.get("/api/courses/{course_id}", response_model=CourseDetailOut)
def course_detail(course_id: int, db: DatabaseSession) -> CourseDetailOut:
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")
    skills = db.scalars(
        select(Skill)
        .join(CourseSkill, CourseSkill.skill_id == Skill.skill_id)
        .where(CourseSkill.course_id == course_id)
        .order_by(Skill.skill_name)
    ).all()
    return CourseDetailOut(
        course_id=course.course_id,
        course_name=course.course_name,
        description=course.description,
        duration=course.duration,
        difficulty_level=course.difficulty_level,
        skills=list(skills),
    )


@app.get("/api/courses/{course_id}/assessments", response_model=list[AssessmentOut])
def course_assessments(course_id: int, db: DatabaseSession) -> list[Assessment]:
    if db.get(Course, course_id) is None:
        raise HTTPException(status_code=404, detail="Course not found")
    return list(
        db.scalars(
            select(Assessment)
            .where(Assessment.course_id == course_id)
            .order_by(Assessment.assessment_name)
        ).all()
    )


@app.get("/api/learners/me", response_model=LearnerOut)
def get_profile(learner: CurrentLearner, db: DatabaseSession) -> LearnerOut:
    return learner_output(db, learner)


@app.patch("/api/learners/me", response_model=LearnerOut)
def update_profile(
    payload: LearnerPatch, learner: CurrentLearner, db: DatabaseSession
) -> LearnerOut:
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Provide at least one profile field to update")
    if "name" in changes:
        changes["name"] = changes["name"].strip()
        if not changes["name"]:
            raise HTTPException(status_code=422, detail="Name must not be blank")
    if "email" in changes:
        changes["email"] = str(changes["email"]).strip().lower()
    if changes.get("target_role_id") is not None and db.get(
        JobRole, changes["target_role_id"]
    ) is None:
        raise HTTPException(status_code=404, detail="Target role not found")
    for field, value in changes.items():
        setattr(learner, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if is_email_conflict(exc):
            raise HTTPException(
                status_code=409, detail="An account with that email already exists"
            ) from exc
        raise
    db.refresh(learner)
    return learner_output(db, learner)


@app.get("/api/learners/me/skills", response_model=list[LearnerSkillOut])
def learner_skills(learner: CurrentLearner, db: DatabaseSession) -> list[LearnerSkillOut]:
    rows = db.execute(
        select(Skill, LearnerSkill)
        .join(LearnerSkill, LearnerSkill.skill_id == Skill.skill_id)
        .where(LearnerSkill.learner_id == learner.learner_id)
        .order_by(LearnerSkill.proficiency_level.desc(), Skill.skill_name)
    ).all()
    return [
        LearnerSkillOut(
            skill_id=skill.skill_id,
            skill_name=skill.skill_name,
            description=skill.description,
            proficiency_level=learner_skill.proficiency_level,
            updated_at=learner_skill.updated_at,
        )
        for skill, learner_skill in rows
    ]


@app.put("/api/learners/me/skills/{skill_id}", response_model=LearnerSkillOut)
def set_learner_skill(
    skill_id: int,
    payload: SkillLevelInput,
    learner: CurrentLearner,
    db: DatabaseSession,
) -> LearnerSkillOut:
    skill = db.get(Skill, skill_id)
    if skill is None:
        raise HTTPException(status_code=404, detail="Skill not found")
    learner_skill = db.get(LearnerSkill, (learner.learner_id, skill_id))
    if learner_skill is None:
        learner_skill = LearnerSkill(
            learner_id=learner.learner_id,
            skill_id=skill_id,
            proficiency_level=payload.proficiency_level,
        )
        db.add(learner_skill)
    else:
        learner_skill.proficiency_level = payload.proficiency_level
        learner_skill.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(learner_skill)
    return LearnerSkillOut(
        skill_id=skill.skill_id,
        skill_name=skill.skill_name,
        description=skill.description,
        proficiency_level=learner_skill.proficiency_level,
        updated_at=learner_skill.updated_at,
    )


@app.delete("/api/learners/me/skills/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_learner_skill(skill_id: int, learner: CurrentLearner, db: DatabaseSession) -> Response:
    learner_skill = db.get(LearnerSkill, (learner.learner_id, skill_id))
    if learner_skill is None:
        raise HTTPException(status_code=404, detail="Learner skill not found")
    db.delete(learner_skill)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/learners/me/skill-gaps", response_model=list[SkillGapOut])
def learner_skill_gaps(learner: CurrentLearner, db: DatabaseSession) -> list[SkillGapOut]:
    return get_skill_gaps(db, learner)


@app.get("/api/learners/me/recommendations", response_model=list[RecommendationOut])
def learner_recommendations(
    learner: CurrentLearner, db: DatabaseSession
) -> list[RecommendationOut]:
    return get_recommendations(db, learner)


@app.get("/api/learners/me/enrollments", response_model=list[EnrollmentOut])
def learner_enrollments(learner: CurrentLearner, db: DatabaseSession) -> list[EnrollmentOut]:
    return get_enrollment_outputs(db, learner.learner_id)


@app.post(
    "/api/learners/me/enrollments",
    response_model=EnrollmentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_enrollment(
    payload: EnrollmentCreate, learner: CurrentLearner, db: DatabaseSession
) -> EnrollmentOut:
    course = db.get(Course, payload.course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")
    enrollment = db.scalar(
        select(Enrollment).where(
            Enrollment.learner_id == learner.learner_id,
            Enrollment.course_id == course.course_id,
        )
    )
    if enrollment is not None and enrollment.status != "dropped":
        raise HTTPException(status_code=409, detail="Already enrolled in this course")
    if enrollment is None:
        enrollment = Enrollment(learner_id=learner.learner_id, course_id=course.course_id)
        db.add(enrollment)
    else:
        enrollment.status = "enrolled"
        enrollment.progress_percentage = Decimal("0.00")
        enrollment.completed_at = None
    db.commit()
    db.refresh(enrollment)
    return EnrollmentOut(
        enrollment_id=enrollment.enrollment_id,
        course_id=course.course_id,
        course_name=course.course_name,
        status=enrollment.status,
        progress_percentage=enrollment.progress_percentage,
        enrolled_at=enrollment.enrolled_at,
        completed_at=enrollment.completed_at,
        updated_at=enrollment.updated_at,
    )


@app.patch("/api/learners/me/enrollments/{enrollment_id}", response_model=EnrollmentOut)
def update_enrollment(
    enrollment_id: int,
    payload: EnrollmentPatch,
    learner: CurrentLearner,
    db: DatabaseSession,
) -> EnrollmentOut:
    enrollment = db.scalar(
        select(Enrollment).where(
            Enrollment.enrollment_id == enrollment_id,
            Enrollment.learner_id == learner.learner_id,
        )
    )
    if enrollment is None:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Provide status or progress to update")
    final_status = changes.get("status", enrollment.status)
    if final_status == "completed" and changes.get(
        "progress_percentage", Decimal("100")
    ) != Decimal("100"):
        raise HTTPException(status_code=422, detail="Completed courses must have 100% progress")
    for field, value in changes.items():
        setattr(enrollment, field, value)
    if enrollment.status == "completed":
        enrollment.progress_percentage = Decimal("100.00")
        enrollment.completed_at = datetime.now(timezone.utc)
    else:
        enrollment.completed_at = None
    db.commit()
    db.refresh(enrollment)
    course = db.get(Course, enrollment.course_id)
    return EnrollmentOut(
        enrollment_id=enrollment.enrollment_id,
        course_id=enrollment.course_id,
        course_name=course.course_name,
        status=enrollment.status,
        progress_percentage=enrollment.progress_percentage,
        enrolled_at=enrollment.enrolled_at,
        completed_at=enrollment.completed_at,
        updated_at=enrollment.updated_at,
    )


@app.post(
    "/api/assessments/{assessment_id}/results",
    response_model=AssessmentResultOut,
    status_code=status.HTTP_201_CREATED,
)
def submit_assessment_result(
    assessment_id: int,
    payload: AssessmentResultCreate,
    learner: CurrentLearner,
    db: DatabaseSession,
) -> AssessmentResultOut:
    assessment = db.get(Assessment, assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if payload.score > assessment.total_marks:
        raise HTTPException(status_code=422, detail="Score cannot exceed total marks")
    course = db.get(Course, assessment.course_id)
    result = AssessmentResult(
        assessment_id=assessment_id,
        learner_id=learner.learner_id,
        score=payload.score,
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    return AssessmentResultOut(
        result_id=result.result_id,
        assessment_id=assessment.assessment_id,
        assessment_name=assessment.assessment_name,
        course_id=course.course_id,
        course_name=course.course_name,
        score=result.score,
        total_marks=assessment.total_marks,
        score_percentage=(result.score / assessment.total_marks * Decimal("100")).quantize(
            Decimal("0.01")
        ),
        attempted_at=result.attempted_at,
    )


@app.get("/api/learners/me/assessment-results", response_model=list[AssessmentResultOut])
def learner_assessment_results(
    learner: CurrentLearner, db: DatabaseSession
) -> list[AssessmentResultOut]:
    return get_assessment_result_outputs(db, learner.learner_id)


@app.get("/api/learners/me/report", response_model=LearningReportOut)
def learner_report(learner: CurrentLearner, db: DatabaseSession) -> LearningReportOut:
    skills = learner_skills(learner, db)
    gaps = get_skill_gaps(db, learner)
    required_total = sum(gap.required_level for gap in gaps)
    readiness = None
    if required_total:
        readiness = (
            Decimal("100")
            * sum(min(gap.current_level, gap.required_level) for gap in gaps)
            / required_total
        ).quantize(Decimal("0.01"))
    return LearningReportOut(
        learner=learner_output(db, learner),
        skills=skills,
        skill_gaps=gaps,
        readiness_percentage=readiness,
        recommendations=get_recommendations(db, learner, gaps),
        enrollments=get_enrollment_outputs(db, learner.learner_id),
        assessment_results=get_assessment_result_outputs(db, learner.learner_id),
    )
