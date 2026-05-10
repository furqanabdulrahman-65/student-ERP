from sqlalchemy import Column, Integer, String, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.db.database import Base

class Mark(Base):
    __tablename__ = "marks"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    subject = Column(String, index=True, nullable=False)
    exam_type = Column(String, index=True, nullable=False) # e.g., "Mid-term", "Finals", "Unit Test 1"
    score = Column(Float, nullable=False)
    max_score = Column(Float, default=100.0)

    # Relationships
    student = relationship("Student", back_populates="marks_records")
