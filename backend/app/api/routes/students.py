from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.api import deps
from app.models.student import Student
from app.schemas.student import Student as StudentSchema, StudentCreate, StudentUpdate
from app.services.pdf_extractor import extract_student_data_from_pdf

router = APIRouter()

@router.get("/me", response_model=StudentSchema)
def get_student_me(
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_active_user)
):
    if current_user.role.value != "student":
        raise HTTPException(status_code=403, detail="Only students can access this endpoint")
    
    student = db.query(Student).filter(Student.roll_number == current_user.email).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found for this user")
    return student

@router.get("/", response_model=List[StudentSchema])
def get_students(db: Session = Depends(deps.get_db), skip: int = 0, limit: int = 1000):
    students = db.query(Student).offset(skip).limit(limit).all()
    return students

@router.post("/upload", response_model=List[StudentSchema])
async def upload_student_pdf(file: UploadFile = File(...), db: Session = Depends(deps.get_db)):
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    
    contents = await file.read()
    
    try:
        extracted_data_list = extract_student_data_from_pdf(contents)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error parsing PDF: {str(e)}")
        
    created_students = []
    
    # Keep track of unique fields in the current batch to avoid constraints before commit
    seen_rolls = set()
    seen_aadhars = set()
    
    for extracted_data in extracted_data_list:
        # Provide fallbacks for required fields if they weren't found
        if "name" not in extracted_data or not extracted_data["name"]:
            extracted_data["name"] = "Unknown Student"
        if "class_name" not in extracted_data or not extracted_data["class_name"]:
            extracted_data["class_name"] = "Unknown Class"
            
        # Check if a student with the same roll number exists to avoid unique constraint errors
        roll = extracted_data.get("roll_number")
        if not roll or not str(roll).strip():
            extracted_data["roll_number"] = None
        else:
            if roll in seen_rolls:
                continue # Skip duplicate in batch
                
            existing_student = db.query(Student).filter(Student.roll_number == roll).first()
            if existing_student:
                # Skip if student already exists
                continue
                
            seen_rolls.add(roll)
            
        # Handle empty aadhar_no and unique constraint
        aadhar = extracted_data.get("aadhar_no")
        if not aadhar or not str(aadhar).strip():
            extracted_data["aadhar_no"] = None
        else:
            if aadhar in seen_aadhars:
                extracted_data["aadhar_no"] = None
            else:
                existing_aadhar = db.query(Student).filter(Student.aadhar_no == aadhar).first()
                if existing_aadhar:
                    # We'll set to None so we can still insert the student if roll number is unique
                    extracted_data["aadhar_no"] = None
                else:
                    seen_aadhars.add(aadhar)
                
        db_student = Student(**extracted_data)
        db.add(db_student)
        created_students.append(db_student)
        
    try:
        db.commit()
        for student in created_students:
            db.refresh(student)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error during save: {str(e)}")
    
    return created_students

@router.post("/", response_model=StudentSchema)
def create_student(student: StudentCreate, db: Session = Depends(deps.get_db)):
    # Basic check for roll_number uniqueness if provided
    if student.roll_number:
        existing = db.query(Student).filter(Student.roll_number == student.roll_number).first()
        if existing:
            raise HTTPException(status_code=400, detail="Student with this roll number already exists")
            
    db_student = Student(**student.model_dump())
    db.add(db_student)
    try:
        db.commit()
        db.refresh(db_student)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Error creating student: {str(e)}")
    return db_student

@router.put("/{student_id}", response_model=StudentSchema)
def update_student(student_id: int, student: StudentUpdate, db: Session = Depends(deps.get_db)):
    db_student = db.query(Student).filter(Student.id == student_id).first()
    if not db_student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    if student.roll_number and student.roll_number != db_student.roll_number:
        existing = db.query(Student).filter(Student.roll_number == student.roll_number).first()
        if existing:
            raise HTTPException(status_code=400, detail="Student with this roll number already exists")
    
    update_data = student.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_student, key, value)
        
    try:
        db.commit()
        db.refresh(db_student)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Error updating student: {str(e)}")
    return db_student

@router.delete("/{student_id}")
def delete_student(student_id: int, db: Session = Depends(deps.get_db)):
    db_student = db.query(Student).filter(Student.id == student_id).first()
    if not db_student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    db.delete(db_student)
    db.commit()
    return {"message": "Student deleted successfully"}
