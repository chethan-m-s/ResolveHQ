from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.routers import auth, dashboard, incidents

settings = get_settings()

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

app = FastAPI(
    title=settings.app_name,
    description="Report. Track. Resolve. — Beginner-friendly incident tracking MVP.",
    version="0.1.0",
)

app.include_router(auth.router)
app.include_router(incidents.router)
app.include_router(dashboard.router)


@app.get("/api/v1/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    """Verify that the API and PostgreSQL database connection are working."""
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection failed",
        ) from exc
    return {"status": "ok", "database": "connected"}


if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


def _serve_frontend_page(filename: str) -> FileResponse:
    page_path = FRONTEND_DIR / filename
    if not page_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page not found.")
    return FileResponse(page_path)


@app.get("/", include_in_schema=False)
def login_page() -> FileResponse:
    return _serve_frontend_page("index.html")


@app.get("/register", include_in_schema=False)
def register_page() -> FileResponse:
    return _serve_frontend_page("register.html")


@app.get("/dashboard", include_in_schema=False)
def dashboard_page() -> FileResponse:
    return _serve_frontend_page("dashboard.html")
