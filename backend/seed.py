from app.db.database import SessionLocal
from app.models.user import User, UserRole
from app.core.security import get_password_hash

from app.db.database import SessionLocal, Base, engine
from app.models.user import User, UserRole
from app.models.student import Student
from app.models.attendance import Attendance
from app.models.marks import Mark
from app.models.fees import FeeRecord, FeePayment, FeeStructure, Ledger, AuditLog
from app.core.security import get_password_hash
from datetime import date, timedelta
import random

# Ensure all tables exist before seeding
Base.metadata.create_all(bind=engine)

def seed_db():
    db = SessionLocal()
    admin_email = "admin@nexus.edu"
    admin = db.query(User).filter(User.email == admin_email).first()
    
    if not admin:
        new_admin = User(
            email=admin_email,
            hashed_password=get_password_hash("password123"),
            role=UserRole.admin,
            full_name="School Administrator",
            is_active=True
        )
        db.add(new_admin)
        print(f"Created admin user: {admin_email}")
        
    teacher_email = "teacher@nexus.edu"
    teacher = db.query(User).filter(User.email == teacher_email).first()
    
    if not teacher:
        new_teacher = User(
            email=teacher_email,
            hashed_password=get_password_hash("password123"),
            role=UserRole.teacher,
            full_name="Faculty Member",
            is_active=True
        )
        db.add(new_teacher)
        print(f"Created teacher user: {teacher_email}")
        
    # Check if students exist
    if db.query(Student).count() == 0:
        print("Seeding students, attendance, and marks...")
        classes = ["10-A", "8-C", "12-B"]
        subjects = ["Science", "Math", "History", "English"]
        
        for i in range(1, 51):
            student = Student(
                name=f"Student {i}",
                class_name=random.choice(classes),
                roll_number=f"RN-{1000 + i}"
            )
            db.add(student)
            db.flush() # flush to get student id
            
            # Seed Attendance (last 5 days)
            for d in range(5):
                dt = date.today() - timedelta(days=d)
                status = random.choices(["present", "absent"], weights=[85, 15])[0]
                attendance = Attendance(
                    student_id=student.id,
                    date=dt,
                    status=status
                )
                db.add(attendance)
                
            # Seed Marks
            for sub in subjects:
                mark = Mark(
                    student_id=student.id,
                    subject=sub,
                    exam_type="Mid-term",
                    score=random.uniform(45.0, 98.0)
                )
                db.add(mark)
                
        print("Successfully seeded 50 students with attendance and marks!")

    db.commit()
    db.close()

if __name__ == "__main__":
    seed_db()
