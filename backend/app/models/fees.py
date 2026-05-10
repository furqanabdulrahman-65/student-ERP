from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.database import Base

class FeeStructure(Base):
    __tablename__ = "fee_structures"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    fee_type = Column(String)
    amount = Column(Float)
    class_name = Column(String, nullable=True)
    session = Column(String, nullable=True)
    fine_type = Column(String, default="none") # none, flat, daily
    fine_amount = Column(Float, default=0.0)
    fine_grace_period_days = Column(Integer, default=0)

class FeeRecord(Base):
    __tablename__ = "fee_records"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    fee_type = Column(String, index=True) # Tuition, Transport, Exam, etc.
    installment_name = Column(String, nullable=True) # Term 1, Term 2, etc.
    amount = Column(Float)
    discount = Column(Float, default=0.0)
    late_fee = Column(Float, default=0.0)
    due_date = Column(String) # YYYY-MM-DD
    status = Column(String, default="Pending") # Pending, Paid, Partial, Overdue
    
    student = relationship("Student", back_populates="fee_records")
    payments = relationship("FeePayment", back_populates="fee_record")


class FeePayment(Base):
    __tablename__ = "fee_payments"

    id = Column(Integer, primary_key=True, index=True)
    fee_record_id = Column(Integer, ForeignKey("fee_records.id"))
    amount = Column(Float)
    payment_method = Column(String) # Cash, UPI, Card
    status = Column(String, default="Success") # Initiated, Success, Failed, Refunded
    payment_date = Column(DateTime, default=datetime.utcnow)
    transaction_id = Column(String, nullable=True, unique=True)
    remarks = Column(String, nullable=True)

    fee_record = relationship("FeeRecord", back_populates="payments")

class Ledger(Base):
    __tablename__ = "ledgers"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    transaction_type = Column(String) # Debit (Fee due), Credit (Payment/Refund)
    amount = Column(Float)
    description = Column(String)
    ref_id = Column(String, nullable=True) # Record ID or Payment ID
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student", backref="ledger_entries")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id")) # Who did it
    action = Column(String) # Created, Updated, Deleted
    entity_name = Column(String) # FeeRecord, FeePayment, etc.
    entity_id = Column(Integer)
    details = Column(String) # JSON string of what changed
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    user = relationship("User")
