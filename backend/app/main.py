from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.db.database import engine, Base
from app.api.routes import auth, users, dashboard, students, attendance, marks, fees
import os

# Create all database tables (for development MVP)
# In production, use Alembic migrations instead
Base.metadata.create_all(bind=engine)

os.makedirs("public/uploads", exist_ok=True)

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

app.mount("/public", StaticFiles(directory="public"), name="public")

# Set all CORS enabled origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Change this in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Root path
@app.get("/")
def root():
    return {"message": "Welcome to the School ERP API! Navigate to /docs for the API documentation."}

# Include routers
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/auth", tags=["auth"])
app.include_router(users.router, prefix=f"{settings.API_V1_STR}/users", tags=["users"])
app.include_router(dashboard.router, prefix=f"{settings.API_V1_STR}/dashboard", tags=["dashboard"])
app.include_router(students.router, prefix=f"{settings.API_V1_STR}/students", tags=["students"])
app.include_router(attendance.router, prefix=f"{settings.API_V1_STR}/attendance", tags=["attendance"])
app.include_router(marks.router, prefix=f"{settings.API_V1_STR}/marks", tags=["marks"])
app.include_router(fees.router, prefix=f"{settings.API_V1_STR}/fees", tags=["fees"])
