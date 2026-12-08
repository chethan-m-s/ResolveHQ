from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Incident, IncidentSeverity, IncidentStatus, User
from app.schemas import DashboardSummaryResponse

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardSummaryResponse:
    """Return real-time incident counts by status and severity for the current user."""
    status_rows = db.execute(
        select(Incident.status, func.count(Incident.id))
        .where(Incident.user_id == current_user.id)
        .group_by(Incident.status)
    ).all()

    status_counts = {item.value: 0 for item in IncidentStatus}
    for status_value, count in status_rows:
        key = status_value.value if isinstance(status_value, IncidentStatus) else str(status_value)
        status_counts[key] = count

    severity_rows = db.execute(
        select(Incident.severity, func.count(Incident.id))
        .where(Incident.user_id == current_user.id)
        .group_by(Incident.severity)
    ).all()

    severity_counts = {item.value: 0 for item in IncidentSeverity}
    for severity_value, count in severity_rows:
        key = (
            severity_value.value
            if isinstance(severity_value, IncidentSeverity)
            else str(severity_value)
        )
        severity_counts[key] = count

    total = sum(status_counts.values())
    return DashboardSummaryResponse(
        total=total,
        open=status_counts[IncidentStatus.OPEN.value],
        in_progress=status_counts[IncidentStatus.IN_PROGRESS.value],
        resolved=status_counts[IncidentStatus.RESOLVED.value],
        by_severity=severity_counts,
    )
