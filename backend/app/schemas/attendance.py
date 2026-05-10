from pydantic import BaseModel
from typing import Optional
from datetime import date

class AttendanceBase(BaseModel):
    date: date
    status: str
    remarks: Optional[str] = None

class AttendanceCreate(AttendanceBase):
    student_id: int

class AttendanceUpdate(AttendanceBase):
    pass

class AttendanceInDBBase(AttendanceBase):
    id: int
    student_id: int

    class Config:
        from_attributes = True

class Attendance(AttendanceInDBBase):
    pass

class AttendanceStudentStatus(BaseModel):
    student_id: int
    status: str
    remarks: Optional[str] = None

class AttendanceBulkCreate(BaseModel):
    date: date
    records: list[AttendanceStudentStatus]
