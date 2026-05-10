from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.api import deps
from app.core import security
from app.core.config import settings
from app.models.user import User
from app.schemas.token import Token

router = APIRouter()

@router.post("/login", response_model=Token)
def login_access_token(
    db: Session = Depends(deps.get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
) -> Token:
    """
    OAuth2 compatible token login, get an access token for future requests
    """
    user = db.query(User).filter(User.email == form_data.username).first()
    
    if not user:
        # Check if it's a student roll number or hall ticket
        from app.models.student import Student
        from sqlalchemy import func
        student = db.query(Student).filter(
            (func.lower(Student.roll_number) == form_data.username.lower()) | 
            (func.lower(Student.hall_ticket_no) == form_data.username.lower())
        ).first()
        
        if student:
            # Check if this student already has a user account
            user = db.query(User).filter(User.email == student.roll_number).first()
            if not user:
                # Create a user account on the fly for the student
                user = User(
                    email=student.roll_number,
                    hashed_password=security.get_password_hash(student.roll_number), # Default password is roll number
                    role="student",
                    full_name=student.name,
                    is_active=True
                )
                db.add(user)
                db.commit()
                db.refresh(user)

    if not user or not security.verify_password(form_data.password, user.hashed_password):
        # If student logs in for the first time, their password is their roll number (case-insensitive fallback)
        if user and user.role == "student" and form_data.password.lower() == user.email.lower():
            pass # allow default password
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email, roll number or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
    elif not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
        
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return Token(
        access_token=security.create_access_token(
            user.id, expires_delta=access_token_expires
        ),
        token_type="bearer",
    )
