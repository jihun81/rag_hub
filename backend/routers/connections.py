from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from backend.db.database import get_db
from backend.models.document import Connection, User
from backend.models.schemas import ConnectionCreate, ConnectionResponse
from backend.core.security import get_current_user

router = APIRouter()

@router.post("/", response_model=ConnectionResponse)
def create_connection(conn_in: ConnectionCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    conn_db = Connection(
        name=conn_in.name,
        description=conn_in.description,
        owner_id=current_user.id
    )
    db.add(conn_db)
    db.commit()
    db.refresh(conn_db)
    return conn_db

@router.get("/", response_model=List[ConnectionResponse])
def list_connections(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # 관리자가 아니면 본인 것만, 관리자면 전체 볼 수 있게 할지 결정 필요
    # 현재는 본인 것만 리스팅
    if current_user.role == "admin":
        return db.query(Connection).all()
    return db.query(Connection).filter(Connection.owner_id == current_user.id).all()

@router.delete("/{conn_id}")
def delete_connection(conn_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    conn = db.query(Connection).filter(Connection.id == conn_id).first()
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    
    if conn.owner_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
        
    db.delete(conn)
    db.commit()
    return {"message": "Connection deleted"}
