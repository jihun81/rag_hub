from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.models.document import Document
from backend.models.schemas import PipelineStatus

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("/status/{doc_id}", response_model=PipelineStatus)
def get_pipeline_status(doc_id: str, db: Session = Depends(get_db)):
    """문서 처리 상태 조회"""
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(404, "문서를 찾을 수 없습니다.")

    progress_map = {
        "pending":    0,
        "processing": 50,
        "done":       100,
        "error":      0
    }
    return PipelineStatus(
        document_id=doc_id,
        status=doc.status,
        progress=progress_map.get(doc.status, 0),
        message=doc.error_msg
    )


@router.get("/jobs")
def list_jobs(db: Session = Depends(get_db)):
    """처리 중인 작업 목록"""
    processing = db.query(Document).filter(
        Document.status.in_(["pending", "processing"])
    ).all()
    return [
        {"id": d.id, "title": d.title, "status": d.status, "created_at": d.created_at}
        for d in processing
    ]
