from sqlalchemy import Column, Integer, String, Boolean, Enum
from sqlalchemy.orm import relationship
import enum
from app.db.database import Base

class UserRole(str, enum.Enum):
    admin = "admin"
    accountant = "accountant"
    teacher = "teacher"
    parent = "parent"
    student = "student"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.parent, nullable=False)
    is_active = Column(Boolean, default=True)
    full_name = Column(String, index=True)
    subject = Column(String, nullable=True)  # Added for teachers

    # Relationships
    students = relationship("Student", back_populates="parent")
