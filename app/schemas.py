from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    target_role_id: int | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class LearnerPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    email: EmailStr | None = None
    target_role_id: int | None = None

    @field_validator("name", "email", mode="before")
    @classmethod
    def reject_null_profile_values(cls, value: object) -> object:
        if value is None:
            raise ValueError("Field cannot be null")
        return value


class LearnerOut(ORMModel):
    learner_id: int
    name: str
    email: EmailStr
    target_role_id: int | None
    target_role_name: str | None = None
    created_at: datetime
    updated_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    learner: LearnerOut


class SkillOut(ORMModel):
    skill_id: int
    skill_name: str
    description: str | None


class SkillLevelInput(BaseModel):
    proficiency_level: int = Field(ge=1, le=5)


class LearnerSkillOut(SkillOut):
    proficiency_level: int
    updated_at: datetime


class RoleOut(ORMModel):
    role_id: int
    role_name: str
    description: str | None


class RequiredSkillOut(SkillOut):
    required_level: int


class RoleDetailOut(RoleOut):
    required_skills: list[RequiredSkillOut]


class CourseOut(ORMModel):
    course_id: int
    course_name: str
    description: str | None
    duration: Decimal
    difficulty_level: str


class CourseDetailOut(CourseOut):
    skills: list[SkillOut]


class AssessmentOut(ORMModel):
    assessment_id: int
    course_id: int
    assessment_name: str
    total_marks: Decimal


class SkillGapOut(BaseModel):
    skill_id: int
    skill_name: str
    required_level: int
    current_level: int
    gap: int
    status: Literal["Met", "Missing", "Needs Improvement"]


class RecommendationOut(CourseOut):
    gaps_addressed_count: int
    total_gap_points_covered: int
    addressed_skills: list[str]


class EnrollmentCreate(BaseModel):
    course_id: int


class EnrollmentPatch(BaseModel):
    status: Literal["enrolled", "in_progress", "completed", "dropped"] | None = None
    progress_percentage: Decimal | None = Field(default=None, ge=0, le=100)

    @field_validator("status", "progress_percentage", mode="before")
    @classmethod
    def reject_null_enrollment_values(cls, value: object) -> object:
        if value is None:
            raise ValueError("Field cannot be null")
        return value


class EnrollmentOut(BaseModel):
    enrollment_id: int
    course_id: int
    course_name: str
    status: str
    progress_percentage: Decimal
    enrolled_at: datetime
    completed_at: datetime | None
    updated_at: datetime


class AssessmentResultCreate(BaseModel):
    score: Decimal = Field(ge=0)


class AssessmentResultOut(BaseModel):
    result_id: int
    assessment_id: int
    assessment_name: str
    course_id: int
    course_name: str
    score: Decimal
    total_marks: Decimal
    score_percentage: Decimal
    attempted_at: datetime


class LearningReportOut(BaseModel):
    learner: LearnerOut
    skills: list[LearnerSkillOut]
    skill_gaps: list[SkillGapOut]
    readiness_percentage: Decimal | None
    recommendations: list[RecommendationOut]
    enrollments: list[EnrollmentOut]
    assessment_results: list[AssessmentResultOut]
