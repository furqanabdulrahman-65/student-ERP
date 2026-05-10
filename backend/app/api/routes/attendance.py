from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Any, List
from datetime import date

from app.api.deps import get_db, get_current_active_user
from app.models.student import Student
from app.models.attendance import Attendance
from app.schemas.attendance import AttendanceBulkCreate, Attendance as AttendanceSchema
from app.models.user import User


router = APIRouter()

@router.get("/classes", response_model=List[str])
def get_classes(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)) -> Any:
    """Get a list of all unique classes."""
    classes = db.query(Student.class_name).distinct().all()
    return [c[0] for c in classes if c[0]]

@router.get("/class/{class_name}")
def get_students_for_attendance(class_name: str, target_date: date = date.today(), db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)) -> Any:
    """Get students in a class with their attendance status for a specific date."""
    students = db.query(Student).filter(Student.class_name == class_name).all()
    
    result = []
    for student in students:
        # Check if attendance exists for this date
        attendance = db.query(Attendance).filter(
            Attendance.student_id == student.id,
            Attendance.date == target_date
        ).first()
        
        result.append({
            "id": student.id,
            "name": student.name,
            "roll_number": student.roll_number,
            "status": attendance.status if attendance else "present" # Default to present
        })
        
    return result

@router.post("/bulk", response_model=dict)
def bulk_create_attendance(
    data: AttendanceBulkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Any:
    """Bulk create or update attendance for students."""
    updated_count = 0
    created_count = 0
    
    for record in data.records:
        # Check if attendance already exists
        existing = db.query(Attendance).filter(
            Attendance.student_id == record.student_id,
            Attendance.date == data.date
        ).first()
        
        if existing:
            existing.status = record.status
            existing.remarks = record.remarks
            updated_count += 1
        else:
            new_attendance = Attendance(
                student_id=record.student_id,
                date=data.date,
                status=record.status,
                remarks=record.remarks
            )
            db.add(new_attendance)
            created_count += 1
            
    db.commit()
    
    return {
        "message": "Attendance saved successfully",
        "created": created_count,
        "updated": updated_count
    }
