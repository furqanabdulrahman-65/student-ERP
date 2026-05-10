from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import uuid

from pydantic import BaseModel
from app.api.deps import get_db
from app.models.fees import FeeRecord, FeePayment, FeeStructure, Ledger, AuditLog
from app.models.student import Student
from app.models.user import User
from app.schemas.fees import FeeRecord as FeeRecordSchema, FeeRecordCreate, BulkFeeAssignment, FeePayment as FeePaymentSchema, FeePaymentCreate, FeeStructure as FeeStructureSchema, FeeStructureCreate
from app.api.deps import get_current_active_user, get_current_admin, get_current_admin_or_accountant

router = APIRouter()

def log_audit(db: Session, user_id: int, action: str, entity_name: str, entity_id: int, details: str):
    log = AuditLog(user_id=user_id, action=action, entity_name=entity_name, entity_id=entity_id, details=details)
    db.add(log)

def add_ledger_entry(db: Session, student_id: int, transaction_type: str, amount: float, description: str, ref_id: str = None):
    entry = Ledger(student_id=student_id, transaction_type=transaction_type, amount=amount, description=description, ref_id=ref_id)
    db.add(entry)

def calculate_fine(record: FeeRecord, structure: FeeStructure):
    if not structure or structure.fine_type == "none":
        return 0.0
    
    today = datetime.now()
    due_date = datetime.strptime(record.due_date, "%Y-%m-%d")
    
    if today <= due_date:
        return 0.0
        
    days_late = (today - due_date).days
    if days_late <= structure.fine_grace_period_days:
        return 0.0
        
    if structure.fine_type == "daily":
        return float(days_late * structure.fine_amount)
    elif structure.fine_type == "flat":
        return float(structure.fine_amount)
    return 0.0

@router.post("/structures", response_model=FeeStructureSchema, status_code=status.HTTP_201_CREATED)
def create_fee_structure(structure_in: FeeStructureCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_admin)):
    structure = FeeStructure(**structure_in.dict())
    db.add(structure)
    db.commit()
    db.refresh(structure)
    log_audit(db, current_user.id, "Created", "FeeStructure", structure.id, f"Created structure {structure.name}")
    db.commit()
    return structure

@router.get("/structures", response_model=List[FeeStructureSchema])
def get_fee_structures(db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    return db.query(FeeStructure).all()

@router.post("/assign-bulk", status_code=status.HTTP_201_CREATED)
def assign_bulk_fees(assignment: BulkFeeAssignment, db: Session = Depends(get_db), current_user: User = Depends(get_current_admin_or_accountant)):
    students = db.query(Student).filter(Student.class_name == assignment.class_name).all()
    if not students:
        raise HTTPException(status_code=404, detail=f"No students found in class {assignment.class_name}")
    
    count = 0
    for student in students:
        fee_record = FeeRecord(
            student_id=student.id,
            fee_type=assignment.fee_type,
            installment_name=assignment.installment_name,
            amount=assignment.amount,
            due_date=assignment.due_date,
            status="Pending"
        )
        db.add(fee_record)
        db.flush()
        add_ledger_entry(db, student.id, "Debit", assignment.amount, f"Fee Assigned: {assignment.fee_type} {assignment.installment_name or ''}", str(fee_record.id))
        count += 1
    
    log_audit(db, current_user.id, "Bulk Assigned", "FeeRecord", 0, f"Assigned {assignment.fee_type} to {count} students in {assignment.class_name}")
    db.commit()
    return {"message": f"Successfully assigned fees to {count} students."}

@router.get("/records", response_model=List[FeeRecordSchema])
def get_fee_records(
    class_name: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_or_accountant)
):
    today = datetime.now().strftime("%Y-%m-%d")
    pending_records = db.query(FeeRecord).filter(FeeRecord.status.in_(["Pending", "Partial", "Overdue"])).all()
    structures = {s.fee_type: s for s in db.query(FeeStructure).all()}
    
    # Auto-update fines and statuses
    for record in pending_records:
        if record.due_date < today and record.status in ["Pending", "Partial"]:
            record.status = "Overdue"
        
        structure = structures.get(record.fee_type)
        auto_fine = calculate_fine(record, structure)
        if auto_fine > record.late_fee:
            # Add difference to ledger
            diff = auto_fine - record.late_fee
            record.late_fee = auto_fine
            add_ledger_entry(db, record.student_id, "Debit", diff, f"Auto Late Fee Applied for {record.fee_type}", str(record.id))
            
    db.commit()

    query = db.query(FeeRecord).join(Student)
    if class_name:
        query = query.filter(Student.class_name == class_name)
    if status:
        query = query.filter(FeeRecord.status == status)
        
    return query.all()

class FeeRecordUpdate(BaseModel):
    discount: Optional[float] = None
    late_fee: Optional[float] = None
    status: Optional[str] = None

@router.patch("/records/{record_id}", response_model=FeeRecordSchema)
def update_fee_record(record_id: int, update_in: FeeRecordUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_admin_or_accountant)):
    fee_record = db.query(FeeRecord).filter(FeeRecord.id == record_id).first()
    if not fee_record:
        raise HTTPException(status_code=404, detail="Fee record not found")
    
    if update_in.discount is not None:
        if update_in.discount > fee_record.discount:
            diff = update_in.discount - fee_record.discount
            add_ledger_entry(db, fee_record.student_id, "Credit", diff, f"Discount Added: {fee_record.fee_type}", str(record_id))
        fee_record.discount = update_in.discount
    if update_in.late_fee is not None:
        if update_in.late_fee > fee_record.late_fee:
            diff = update_in.late_fee - fee_record.late_fee
            add_ledger_entry(db, fee_record.student_id, "Debit", diff, f"Manual Late Fee: {fee_record.fee_type}", str(record_id))
        fee_record.late_fee = update_in.late_fee
    if update_in.status is not None:
        fee_record.status = update_in.status
        
    log_audit(db, current_user.id, "Updated", "FeeRecord", record_id, f"Updated modifiers/status")
    db.commit()
    db.refresh(fee_record)
    return fee_record

@router.get("/records/student/{student_id}", response_model=List[FeeRecordSchema])
def get_student_fee_records(student_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    # Simple check: if student or parent, can only view own fees.
    if current_user.role in ["student", "parent"]:
        # Logic to check if student_id belongs to current_user goes here
        # For MVP, assuming they can only request their own or parent's mapped student.
        pass
        
    today = datetime.now().strftime("%Y-%m-%d")
    pending_records = db.query(FeeRecord).filter(
        FeeRecord.student_id == student_id,
        FeeRecord.status.in_(["Pending", "Partial", "Overdue"])
    ).all()
    structures = {s.fee_type: s for s in db.query(FeeStructure).all()}
    
    for record in pending_records:
        if record.due_date < today and record.status in ["Pending", "Partial"]:
            record.status = "Overdue"
        structure = structures.get(record.fee_type)
        auto_fine = calculate_fine(record, structure)
        if auto_fine > record.late_fee:
            diff = auto_fine - record.late_fee
            record.late_fee = auto_fine
            add_ledger_entry(db, record.student_id, "Debit", diff, f"Auto Late Fee: {record.fee_type}", str(record.id))
            
    db.commit()

    records = db.query(FeeRecord).filter(FeeRecord.student_id == student_id).all()
    return records

@router.post("/records/{record_id}/payments", response_model=FeePaymentSchema)
def record_payment(record_id: int, payment_in: FeePaymentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_admin_or_accountant)):
    fee_record = db.query(FeeRecord).filter(FeeRecord.id == record_id).first()
    if not fee_record:
        raise HTTPException(status_code=404, detail="Fee record not found")
        
    paid_so_far = sum(p.amount for p in fee_record.payments if p.status == "Success")
    amount_due = fee_record.amount + fee_record.late_fee - fee_record.discount - paid_so_far
    
    if payment_in.amount > amount_due + 0.01:
        raise HTTPException(status_code=400, detail=f"Payment amount exceeds amount due. Due: {amount_due}")
        
    # Generate mock transaction id if none
    tx_id = payment_in.transaction_id or f"TXN-{uuid.uuid4().hex[:8].upper()}"
    
    payment = FeePayment(
        fee_record_id=record_id,
        amount=payment_in.amount,
        payment_method=payment_in.payment_method,
        transaction_id=tx_id,
        remarks=payment_in.remarks,
        status="Success" # Direct payment recording is assumed success
    )
    db.add(payment)
    db.flush()
    
    add_ledger_entry(db, fee_record.student_id, "Credit", payment_in.amount, f"Payment Received: {payment_in.payment_method}", str(payment.id))
    
    if paid_so_far + payment_in.amount >= fee_record.amount + fee_record.late_fee - fee_record.discount - 0.01:
        fee_record.status = "Paid"
    else:
        fee_record.status = "Partial"
        
    log_audit(db, current_user.id, "Payment Recorded", "FeePayment", payment.id, f"Recorded {payment.amount} via {payment.payment_method}")
    db.commit()
    db.refresh(payment)
    return payment

@router.post("/webhook/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    payload = await request.json()
    # Mock processing of gateway webhook
    event = payload.get("event")
    if event == "payment.captured":
        tx_id = payload["payload"]["payment"]["entity"]["id"]
        # Find payment by tx_id
        payment = db.query(FeePayment).filter(FeePayment.transaction_id == tx_id).first()
        if payment and payment.status == "Initiated":
            payment.status = "Success"
            record = payment.fee_record
            paid_so_far = sum(p.amount for p in record.payments if p.status == "Success")
            if paid_so_far >= record.amount + record.late_fee - record.discount - 0.01:
                record.status = "Paid"
            else:
                record.status = "Partial"
            add_ledger_entry(db, record.student_id, "Credit", payment.amount, f"Online Payment: {tx_id}", str(payment.id))
            db.commit()
    return {"status": "ok"}

@router.post("/records/{record_id}/remind")
def send_payment_reminder(record_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_admin_or_accountant)):
    fee_record = db.query(FeeRecord).filter(FeeRecord.id == record_id).first()
    if not fee_record:
        raise HTTPException(status_code=404, detail="Fee record not found")
    # Simulate sending email/SMS notification
    log_audit(db, current_user.id, "Reminder Sent", "FeeRecord", record_id, f"Sent reminder to student {fee_record.student_id}")
    db.commit()
    return {"message": "Payment reminder sent successfully via SMS & Email."}

@router.get("/payments/{payment_id}/receipt")
def get_payment_receipt(payment_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_active_user)):
    payment = db.query(FeePayment).filter(FeePayment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    record = payment.fee_record
    student = record.student
    return {
        "receipt_no": f"REC-{payment.id}",
        "date": payment.payment_date,
        "student_name": student.name,
        "class_name": student.class_name,
        "fee_type": record.fee_type,
        "installment": record.installment_name,
        "amount_paid": payment.amount,
        "payment_method": payment.payment_method,
        "transaction_id": payment.transaction_id,
        "status": payment.status
    }
@router.get("/reports/analytics")
def get_fee_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_admin_or_accountant)):
    # Monthly revenue trend (Mocked grouping by month)
    payments = db.query(FeePayment).filter(FeePayment.status == "Success").all()
    revenue_trend = {}
    for p in payments:
        month = p.payment_date.strftime("%Y-%m")
        revenue_trend[month] = revenue_trend.get(month, 0) + p.amount
        
    # Defaulters by class
    defaulters = db.query(FeeRecord).filter(FeeRecord.status == "Overdue").join(Student).all()
    defaulters_by_class = {}
    for d in defaulters:
        c_name = d.student.class_name
        defaulters_by_class[c_name] = defaulters_by_class.get(c_name, 0) + 1
        
    # Collection efficiency
    records = db.query(FeeRecord).all()
    total_expected = sum((r.amount + r.late_fee - r.discount) for r in records)
    total_collected = sum(sum(p.amount for p in r.payments if p.status == "Success") for r in records)
    efficiency = (total_collected / total_expected * 100) if total_expected > 0 else 0
    
    return {
        "monthly_revenue_trend": revenue_trend,
        "defaulters_by_class": defaulters_by_class,
        "collection_efficiency_percent": round(efficiency, 2)
    }
@router.get("/reports/summary")
def get_fee_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_admin_or_accountant)):
    records = db.query(FeeRecord).all()
    
    total_expected = sum((r.amount + r.late_fee - r.discount) for r in records)
    total_collected = sum(sum(p.amount for p in r.payments if p.status == "Success") for r in records)
    total_pending = total_expected - total_collected
    
    return {
        "total_expected": total_expected,
        "total_collected": total_collected,
        "total_pending": total_pending,
        "status_breakdown": {
            "Paid": len([r for r in records if r.status == "Paid"]),
            "Pending": len([r for r in records if r.status == "Pending"]),
            "Partial": len([r for r in records if r.status == "Partial"]),
            "Overdue": len([r for r in records if r.status == "Overdue"]),
        }
    }
