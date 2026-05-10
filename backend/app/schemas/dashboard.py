from pydantic import BaseModel
from typing import List, Optional

class DashboardInsight(BaseModel):
    id: int
    text: str
    type: str # "positive", "negative", "neutral"

class DashboardStats(BaseModel):
    total_students: int
    students_trend: str
    average_attendance: float
    attendance_trend: str
    upcoming_events: str
    events_subtext: str

class DashboardResponse(BaseModel):
    stats: DashboardStats
    insights: List[DashboardInsight]
