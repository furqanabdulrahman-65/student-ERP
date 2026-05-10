from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.api import deps
from app.models.student import Student
from app.models.attendance import Attendance
from app.models.marks import Mark
from app.models.user import User, UserRole
from app.schemas.dashboard import DashboardResponse, DashboardStats, DashboardInsight

router = APIRouter()

@router.get("/", response_model=DashboardResponse)
def get_dashboard_data(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_user)
):
    if current_user.role == UserRole.student:
        # Match student by email or roll number
        student = db.query(Student).filter((Student.email == current_user.email) | (Student.roll_number == current_user.email)).first()
        
        if not student:
            # Student account created but student profile not linked/found yet
            stats = DashboardStats(
                total_students=0, students_trend="No profile linked",
                average_attendance=0.0, attendance_trend="N/A",
                upcoming_events="No data", events_subtext="Please contact admin"
            )
            return DashboardResponse(stats=stats, insights=[
                DashboardInsight(id=1, text="Your student profile is not linked. Please contact the administrator.", type="negative")
            ])
            
        # Student specific stats
        total_attendance_records = db.query(Attendance).filter(Attendance.student_id == student.id).count()
        present_records = db.query(Attendance).filter(Attendance.student_id == student.id, Attendance.status == "present").count()
        attendance_percentage = 0.0
        if total_attendance_records > 0:
            attendance_percentage = (present_records / total_attendance_records) * 100.0
            
        avg_score = db.query(func.avg(Mark.score)).filter(Mark.student_id == student.id).scalar()
        
        insights = []
        if attendance_percentage < 75 and total_attendance_records > 0:
            insights.append(DashboardInsight(id=1, text=f"Your attendance is {attendance_percentage:.1f}%. Please improve.", type="negative"))
        elif total_attendance_records > 0:
            insights.append(DashboardInsight(id=1, text=f"Great job! Your attendance is {attendance_percentage:.1f}%.", type="positive"))
        else:
             insights.append(DashboardInsight(id=1, text="No attendance records found yet.", type="neutral"))
            
        if avg_score:
            if avg_score > 75:
                insights.append(DashboardInsight(id=2, text=f"Your average score is {avg_score:.1f}%. Excellent!", type="positive"))
            else:
                insights.append(DashboardInsight(id=2, text=f"Your average score is {avg_score:.1f}%. Keep working hard.", type="neutral"))
        else:
            insights.append(DashboardInsight(id=2, text="No exam scores available yet.", type="neutral"))
                
        stats = DashboardStats(
            total_students=1, 
            students_trend=f"Class: {student.class_name}", 
            average_attendance=round(attendance_percentage, 1),
            attendance_trend="Your current attendance",
            upcoming_events="Mid-terms",
            events_subtext="Starts in 14 days"
        )
        return DashboardResponse(stats=stats, insights=insights)

    # --- ADMIN / TEACHER LOGIC (Aggregate data) ---
    # Calculate Total Students
    total_students = db.query(Student).count()

    # Calculate Average Attendance
    total_attendance_records = db.query(Attendance).count()
    present_records = db.query(Attendance).filter(Attendance.status == "present").count()
    
    attendance_percentage = 0.0
    if total_attendance_records > 0:
        attendance_percentage = (present_records / total_attendance_records) * 100.0

    # Calculate insights based on real data
    insights = []
    
    # Insight 1: Low Attendance Warning
    low_attendance_students = db.query(
        Attendance.student_id, func.count(Attendance.id).label('absences')
    ).filter(Attendance.status == 'absent').group_by(Attendance.student_id).having(func.count(Attendance.id) >= 3).all()

    if low_attendance_students:
        insights.append(DashboardInsight(
            id=1,
            text=f"Attention required: {len(low_attendance_students)} students have missed 3 or more days recently.",
            type="negative"
        ))
    else:
         insights.append(DashboardInsight(
            id=1,
            text="Attendance is strong across all tracked classes.",
            type="positive"
        ))

    # Insight 2: Exam Performance
    avg_score = db.query(func.avg(Mark.score)).scalar()
    if avg_score and avg_score > 75:
        insights.append(DashboardInsight(
            id=2,
            text=f"Great job! The school's overall average exam score is {avg_score:.1f}%.",
            type="positive"
        ))
    elif avg_score:
        insights.append(DashboardInsight(
            id=2,
            text=f"The school's overall average exam score is currently {avg_score:.1f}%.",
            type="neutral"
        ))
    else:
        insights.append(DashboardInsight(
            id=2,
            text="No recent exam data available to generate performance insights.",
            type="neutral"
        ))

    stats = DashboardStats(
        total_students=total_students,
        students_trend="+5% new enrollments", 
        average_attendance=round(attendance_percentage, 1),
        attendance_trend="Stable this week",
        upcoming_events="Mid-terms",
        events_subtext="Starts in 14 days"
    )

    return DashboardResponse(stats=stats, insights=insights)
