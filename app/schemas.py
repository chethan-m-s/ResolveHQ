from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models import IncidentSeverity, IncidentStatus


def _strip_text(value: str) -> str:
    return value.strip()


class UserRegisterRequest(BaseModel):
    """Payload for registering a new user account."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = _strip_text(value)
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 non-space characters.")
        return cleaned


class UserLoginRequest(BaseModel):
    """Payload for logging in with email and password."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Public user representation (never includes password_hash)."""

    id: int
    full_name: str
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    """JWT access token response returned after successful login."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class IncidentCreateRequest(BaseModel):
    """Payload for creating a new incident."""

    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5, max_length=5000)
    severity: IncidentSeverity = IncidentSeverity.MEDIUM

    @field_validator("title", "description")
    @classmethod
    def validate_non_empty(cls, value: str) -> str:
        cleaned = _strip_text(value)
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class IncidentUpdateRequest(BaseModel):
    """Payload for editing an incident's title, description, severity, and optional status."""

    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5, max_length=5000)
    severity: IncidentSeverity
    status: IncidentStatus | None = None

    @field_validator("title", "description")
    @classmethod
    def validate_non_empty(cls, value: str) -> str:
        cleaned = _strip_text(value)
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class IncidentStatusUpdateRequest(BaseModel):
    """Payload for updating only an incident's status."""

    status: IncidentStatus


class IncidentResponse(BaseModel):
    """Serialized incident returned by the API."""

    id: int
    title: str
    description: str
    severity: IncidentSeverity
    status: IncidentStatus
    user_id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DashboardSummaryResponse(BaseModel):
    """Aggregated incident counts for the authenticated user."""

    total: int
    open: int
    in_progress: int
    resolved: int
    by_severity: dict[str, int]
