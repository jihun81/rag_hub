import asyncio
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.db.chroma import ChromaVersionMismatchError
from backend.models.document import Document, User
from backend.models.schemas import (
    DocumentResponse, DocumentListResponse,
    DocumentDetailResponse, ChunkResponse
)
from backend.services.pipeline import run_pipeline, compute_file_hash
from backend.core.config import settings
from backend.core.security import get_current_user


router = APIRouter(prefix="/documents", tags=["documents"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc", ".pptx", ".ppt", ".xlsx", ".xls", ".csv", ".txt", ".md"}


@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    connection_id: str = None, # 커넥션 ID 추가
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """파일 업로드 + 파이프라인 백그라운드 실행"""
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, f"지원하지 않는 파일 형식: {ext}")

    # 파일 크기 확인
    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > settings.max_file_size_mb:
        raise HTTPException(400, f"파일 크기 초과: {size_mb:.1f}MB (최대 {settings.max_file_size_mb}MB)")

    # 저장 경로
    upload_path = Path(settings.upload_dir) / file.filename
    with open(upload_path, "wb") as f:
        f.write(content)

    # 중복 체크
    file_hash = compute_file_hash(str(upload_path))
    existing = db.query(Document).filter(Document.file_hash == file_hash).first()
    if existing:
        upload_path.unlink(missing_ok=True)
        raise HTTPException(409, f"이미 처리된 파일입니다. (문서 ID: {existing.id})")

    # 문서 레코드 생성
    doc = Document(
        title=Path(file.filename).stem,
        source_type="file",
        file_type=ext.lstrip("."),
        file_path=str(upload_path),
        file_hash=file_hash,
        file_size=len(content),
        status="pending",
        owner_id=current_user.id,
        connection_id=connection_id # 커넥션 ID 저장
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 파이프라인 백그라운드 실행
    source_info = {
        "title": doc.title,
        "source_type": "file",
        "file_type": doc.file_type,
        "document_id": doc.id
    }
    background_tasks.add_task(
        run_pipeline, doc.id, str(upload_path), "file", source_info, db
    )

    return doc


@router.get("", response_model=DocumentListResponse)
def list_documents(
    source_type: str = None,
    status: str = None,
    tags: str = None,
    connection_id: str = None, # 커넥션 필터 추가
    page: int = 1,
    size: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """문서 목록 조회 (필터 + 페이지네이션)"""
    query = db.query(Document)
    
    # 관리자가 아니면 자신의 문서만
    if current_user.role != "admin":
        query = query.filter(Document.owner_id == current_user.id)

    if source_type:
        query = query.filter(Document.source_type == source_type)
    if status:
        query = query.filter(Document.status == status)
    if connection_id: # 커넥션 필터링
        query = query.filter(Document.connection_id == connection_id)
    if tags:
        tag_list = [t.strip() for t in tags.split(",")]
        for tag in tag_list:
            query = query.filter(Document.tags.contains([tag]))

    total = query.count()
    items = query.order_by(Document.created_at.desc()).offset((page - 1) * size).limit(size).all()
    return DocumentListResponse(items=items, total=total, page=page, size=size)


@router.get("/{doc_id}", response_model=DocumentDetailResponse)
def get_document(doc_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """문서 상세 + 청크 목록"""
    query = db.query(Document).filter(Document.id == doc_id)
    if current_user.role != "admin":
        query = query.filter(Document.owner_id == current_user.id)
        
    doc = query.first()
    if not doc:
        raise HTTPException(404, "문서를 찾을 수 없습니다.")
    return doc


@router.delete("/{doc_id}")
def delete_document(doc_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """문서 삭제 (파일 + SQLite + ChromaDB)"""
    query = db.query(Document).filter(Document.id == doc_id)
    if current_user.role != "admin":
        query = query.filter(Document.owner_id == current_user.id)
        
    doc = query.first()
    if not doc:
        raise HTTPException(404, "문서를 찾을 수 없습니다.")

    # ChromaDB 청크 삭제
    try:
        from backend.services.pipeline.embedder import VectorEmbedder
        VectorEmbedder().delete_document_chunks(doc_id)
    except ChromaVersionMismatchError as e:
        raise HTTPException(503, detail=str(e))
    except Exception as e:
        raise HTTPException(503, detail=f"ChromaDB 처리 중 오류가 발생했습니다. (외부 Chroma 사용 시 서버·클라이언트 버전을 맞춰 주세요.) 상세: {e!s}")

    # 파일 삭제
    if doc.file_path:
        Path(doc.file_path).unlink(missing_ok=True)

    db.delete(doc)
    db.commit()
    return {"ok": True}


@router.post("/{doc_id}/reprocess", response_model=DocumentResponse)
def reprocess_document(
    doc_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """문서 재처리"""
    query = db.query(Document).filter(Document.id == doc_id)
    if current_user.role != "admin":
        query = query.filter(Document.owner_id == current_user.id)
        
    doc = query.first()
    if not doc:
        raise HTTPException(404, "문서를 찾을 수 없습니다.")
    if not doc.file_path or not Path(doc.file_path).exists():
        raise HTTPException(400, "원본 파일이 없어 재처리할 수 없습니다.")

    # 기존 청크 삭제 (ChromaDB 오류 시 사용자에게 명확히 안내)
    from backend.models.document import Chunk
    from backend.services.pipeline.embedder import VectorEmbedder
    db.query(Chunk).filter(Chunk.document_id == doc_id).delete()
    try:
        VectorEmbedder().delete_document_chunks(doc_id)
    except ChromaVersionMismatchError as e:
        raise HTTPException(503, detail=str(e))
    except Exception as e:
        raise HTTPException(503, detail=f"ChromaDB 연결/처리 오류로 재처리를 시작할 수 없습니다. (외부 Chroma 사용 시 서버·클라이언트 버전을 맞춰 주세요.) 상세: {e!s}")

    doc.status = "pending"
    doc.chunk_count = 0
    doc.error_msg = None
    db.commit()
    db.refresh(doc)

    source_info = {
        "title": doc.title,
        "source_type": doc.source_type,
        "file_type": doc.file_type,
        "document_id": doc.id
    }
    background_tasks.add_task(
        run_pipeline, doc.id, doc.file_path, doc.source_type, source_info, db
    )
    return doc
