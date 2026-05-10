from pydantic import BaseModel

class MarkBase(BaseModel):
    subject: str
    exam_type: str
    score: float
    max_score: float = 100.0

class MarkCreate(MarkBase):
    student_id: int

class MarkUpdate(MarkBase):
    pass

class MarkInDBBase(MarkBase):
    id: int
    student_id: int

    class Config:
        from_attributes = True

class Mark(MarkInDBBase):
    pass

class MarkStudentScore(BaseModel):
    student_id: int
    score: float

class MarkBulkCreate(BaseModel):
    subject: str
    exam_type: str
    max_score: float = 100.0
    records: list[MarkStudentScore]
