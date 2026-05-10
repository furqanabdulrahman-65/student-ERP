from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class FeePaymentBase(BaseModel):
    amount: float
    payment_method: str
    transaction_id: Optional[str] = None
    remarks: Optional[str] = None
    status: Optional[str] = "Success"

class FeePaymentCreate(FeePaymentBase):
    pass

class FeePayment(FeePaymentBase):
    id: int
    fee_record_id: int
    payment_date: datetime

    class Config:
        from_attributes = True

class FeeRecordBase(BaseModel):
    fee_type: str
    installment_name: Optional[str] = None
    amount: float
    discount: Optional[float] = 0.0
    late_fee: Optional[float] = 0.0
    due_date: str
    status: Optional[str] = "Pending"

class FeeRecordCreate(FeeRecordBase):
    student_id: int

class FeeRecord(FeeRecordBase):
    id: int
    student_id: int
    payments: List[FeePayment] = []

    class Config:
        from_attributes = True

class BulkFeeAssignment(BaseModel):
    class_name: str
    fee_type: str
    amount: float
    due_date: str
    installment_name: Optional[str] = None

class FeeStructureBase(BaseModel):
    name: str
    fee_type: str
    amount: float
    class_name: Optional[str] = None
    session: Optional[str] = None
    fine_type: Optional[str] = "none"
    fine_amount: Optional[float] = 0.0
    fine_grace_period_days: Optional[int] = 0

class FeeStructureCreate(FeeStructureBase):
    pass

class FeeStructure(FeeStructureBase):
    id: int

    class Config:
        from_attributes = True

class LedgerBase(BaseModel):
    transaction_type: str
    amount: float
    description: str
    ref_id: Optional[str] = None

class LedgerCreate(LedgerBase):
    student_id: int

class Ledger(LedgerBase):
    id: int
    student_id: int
    created_at: datetime

    class Config:
        from_attributes = True
