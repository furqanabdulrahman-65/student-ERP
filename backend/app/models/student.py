from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship
from app.db.database import Base

class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    class_name = Column(String, index=True, nullable=False) # E.g. "10-A"
    roll_number = Column(String, unique=True, index=True)
    
    # Extended fields
    hall_ticket_no = Column(String, index=True)
    father_name = Column(String)
    college_code = Column(String)
    gender = Column(String)
    phone_number = Column(String)
    income = Column(String)
    category = Column(String)
    dob = Column(String)
    address = Column(String)
    landline_number = Column(String)
    moles = Column(String)
    email = Column(String)
    religion = Column(String)
    aadhar_no = Column(String, unique=True, index=True)
    photo_url = Column(String)
    
    parent_id = Column(Integer, ForeignKey("users.id"))

    # Relationships
    parent = relationship("User", back_populates="students")
    attendance_records = relationship("Attendance", back_populates="student")
    marks_records = relationship("Mark", back_populates="student")
    fee_records = relationship("FeeRecord", back_populates="student")
