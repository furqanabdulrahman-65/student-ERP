from sqlalchemy import Column, Integer, String, Date, ForeignKey
from sqlalchemy.orm import relationship
from datetime import date
from app.db.database import Base

class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    date = Column(Date, default=date.today, index=True, nullable=False)
    status = Column(String, default="present") # e.g., "present", "absent", "late"
    remarks = Column(String, nullable=True)

    # Relationships
    student = relationship("Student", back_populates="attendance_records")
