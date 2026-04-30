from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from backend.db.database import get_db
from backend.models.document import User
from backend.models.schemas import UserCreate, UserResponse
from backend.core.security import get_password_hash, get_current_admin

router = APIRouter()

@router.post("/", response_model=UserResponse)
def create_user(user_in: UserCreate, db: Session = Depends(get_db)):
    # 이미 존재하는 유저 확인
    user = db.query(User).filter(User.username == user_in.username).first()
    if user:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    # 업체코드 유효성 검사 (업체가 등록된 경우만)
    if user_in.company_code:
        from backend.models.document import Company
        company = db.query(Company).filter(Company.code == user_in.company_code).first()
        if not company:
            raise HTTPException(status_code=400, detail="Invalid company code. Please register the company first.")

    user_db = User(
        username=user_in.username,
        hashed_password=get_password_hash(user_in.password),
        name=user_in.name,
        company_code=user_in.company_code,
        department=user_in.department,
        role=user_in.role
    )
    db.add(user_db)
    db.commit()
    db.refresh(user_db)
    return user_db

@router.get("/", response_model=List[UserResponse])
def read_users(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_admin: User = Depends(get_current_admin)):
    users = db.query(User).offset(skip).limit(limit).all()
    return users
