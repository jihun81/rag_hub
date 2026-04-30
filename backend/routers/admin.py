from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from backend.db.database import get_db
from backend.models.document import Company, User
from backend.models.schemas import CompanyCreate, CompanyResponse
from backend.core.security import get_current_admin

router = APIRouter()

@router.post("/companies", response_model=CompanyResponse)
def create_company(company_in: CompanyCreate, db: Session = Depends(get_db), current_admin: User = Depends(get_current_admin)):
    existing = db.query(Company).filter(Company.code == company_in.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Company code already exists")
    
    company_db = Company(
        code=company_in.code,
        name=company_in.name
    )
    db.add(company_db)
    db.commit()
    db.refresh(company_db)
    return company_db

@router.get("/companies", response_model=List[CompanyResponse])
def list_companies(db: Session = Depends(get_db)):
    # 업체 목록은 로그인 전에도 (회원가입 시) 필요할 수 있으므로 공개 또는 일반 로그인 권한
    return db.query(Company).all()

@router.delete("/companies/{code}")
def delete_company(code: str, db: Session = Depends(get_db), current_admin: User = Depends(get_current_admin)):
    company = db.query(Company).filter(Company.code == code).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    db.delete(company)
    db.commit()
    return {"message": "Company deleted"}
