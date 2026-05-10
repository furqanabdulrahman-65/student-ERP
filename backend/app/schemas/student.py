from pydantic import BaseModel
from typing import Optional, List
from .attendance import Attendance
from .marks import Mark

class StudentBase(BaseModel):
    name: str
    class_name: str
    roll_number: Optional[str] = None
    hall_ticket_no: Optional[str] = None
    father_name: Optional[str] = None
    college_code: Optional[str] = None
    gender: Optional[str] = None
    phone_number: Optional[str] = None
    income: Optional[str] = None
    category: Optional[str] = None
    dob: Optional[str] = None
    address: Optional[str] = None
    landline_number: Optional[str] = None
    moles: Optional[str] = None
    email: Optional[str] = None
    religion: Optional[str] = None
    aadhar_no: Optional[str] = None
    photo_url: Optional[str] = None

class StudentCreate(StudentBase):
    parent_id: Optional[int] = None

class StudentUpdate(StudentBase):
    pass

class StudentInDBBase(StudentBase):
    id: int
    parent_id: Optional[int] = None

    class Config:
        from_attributes = True

class Student(StudentInDBBase):
    attendance_records: List[Attendance] = []
    marks_records: List[Mark] = []
