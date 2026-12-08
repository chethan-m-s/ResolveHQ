from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Incident, IncidentSeverity, IncidentStatus, User
from app.schemas import (
    IncidentCreateRequest,
    IncidentResponse,
    IncidentStatusUpdateRequest,
    IncidentUpdateRequest,
)

router = APIRouter(prefix="/api/v1/incidents", tags=["Incidents"])


def _get_owned_incident(db: Session, incident_id: int, user_id: int) -> Incident:
    """Fetch an incident only if it belongs to the requesting user."""
    incident = db.scalar(
        select(Incident).where(
            Incident.id == incident_id,
            Incident.user_id == user_id,
        )
    )
    if incident is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident not found.",
        )
    return incident


@router.post(
    "",
    response_model=IncidentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_incident(
    payload: IncidentCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Incident:
    """Create a new incident owned by the currently authenticated user."""
    incident = Incident(
        title=payload.title,
        description=payload.description,
        severity=payload.severity,
        status=IncidentStatus.OPEN,
        user_id=current_user.id,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)
    return incident


@router.get("", response_model=list[IncidentResponse])
def list_incidents(
    status_filter: IncidentStatus | None = Query(default=None, alias="status"),
    severity: IncidentSeverity | None = Query(default=None),
    search: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Incident]:
    """List incidents belonging to the current user with optional filters."""
    query = select(Incident).where(Incident.user_id == current_user.id)

    if status_filter is not None:
        query = query.where(Incident.status == status_filter)
    if severity is not None:
        query = query.where(Incident.severity == severity)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(
            or_(
                Incident.title.ilike(pattern),
                Incident.description.ilike(pattern),
            )
        )

    query = query.order_by(Incident.created_at.desc(), Incident.id.desc())
    return list(db.scalars(query).all())


@router.get("/{incident_id}", response_model=IncidentResponse)
def get_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Incident:
    """Fetch a single incident owned by the current user."""
    return _get_owned_incident(db, incident_id, current_user.id)


@router.put("/{incident_id}", response_model=IncidentResponse)
def update_incident(
    incident_id: int,
    payload: IncidentUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Incident:
    """Update an owned incident's title, description, severity, and optional status."""
    incident = _get_owned_incident(db, incident_id, current_user.id)
    incident.title = payload.title
    incident.description = payload.description
    incident.severity = payload.severity
    if payload.status is not None:
        incident.status = payload.status

    db.commit()
    db.refresh(incident)
    return incident


@router.patch("/{incident_id}/status", response_model=IncidentResponse)
def update_incident_status(
    incident_id: int,
    payload: IncidentStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Incident:
    """Transition an owned incident's status."""
    incident = _get_owned_incident(db, incident_id, current_user.id)
    incident.status = payload.status
    db.commit()
    db.refresh(incident)
    return incident


@router.delete("/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Delete an incident owned by the current user."""
    incident = _get_owned_incident(db, incident_id, current_user.id)
    db.delete(incident)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
