from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Any, List

from app.api.deps import get_db, get_current_active_user
from app.models.student import Student
from app.models.marks import Mark
from app.schemas.marks import MarkBulkCreate
from app.models.user import User


router = APIRouter()

@router.get("/classes", response_model=List[str])
def get_classes(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)) -> Any:
    """Get a list of all unique classes."""
    classes = db.query(Student.class_name).distinct().all()
    return [c[0] for c in classes if c[0]]

@router.get("/class/{class_name}")
def get_students_for_marks(class_name: str, subject: str = "", exam_type: str = "", db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)) -> Any:
    """Get students in a class with their marks for a specific subject and exam type."""
    students = db.query(Student).filter(Student.class_name == class_name).all()
    
    result = []
    for student in students:
        # Check if marks exist
        mark = db.query(Mark).filter(
            Mark.student_id == student.id,
            Mark.subject == subject,
            Mark.exam_type == exam_type
        ).first()
        
        result.append({
            "id": student.id,
            "name": student.name,
            "roll_number": student.roll_number,
            "score": mark.score if mark else ""
        })
        
    return result

@router.post("/bulk", response_model=dict)
def bulk_create_marks(
    data: MarkBulkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> Any:
    """Bulk create or update marks for students."""
    updated_count = 0
    created_count = 0
    
    for record in data.records:
        # Check if mark already exists
        existing = db.query(Mark).filter(
            Mark.student_id == record.student_id,
            Mark.subject == data.subject,
            Mark.exam_type == data.exam_type
        ).first()
        
        if existing:
            existing.score = record.score
            existing.max_score = data.max_score
            updated_count += 1
        else:
            new_mark = Mark(
                student_id=record.student_id,
                subject=data.subject,
                exam_type=data.exam_type,
                score=record.score,
                max_score=data.max_score
            )
            db.add(new_mark)
            created_count += 1
            
    db.commit()
    
    return {
        "message": "Marks saved successfully",
        "created": created_count,
        "updated": updated_count
    }
