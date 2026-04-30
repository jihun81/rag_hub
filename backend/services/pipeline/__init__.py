import asyncio
import hashlib
from pathlib import Path
from sqlalchemy.orm import Session

from backend.models.document import Document
from backend.services.pipeline.parser import DocumentParser
from backend.services.pipeline.cleaner import TextCleaner
from backend.services.pipeline.chunker import SemanticChunker
from backend.services.pipeline.refiner import HyDERefiner
from backend.services.pipeline.embedder import VectorEmbedder

parser = DocumentParser()
cleaner = TextCleaner()
chunker = SemanticChunker()
refiner = HyDERefiner()
embedder = VectorEmbedder()


def _update_status(db: Session, doc_id: str, status: str, error_msg: str = None, chunk_count: int = None):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if doc:
        doc.status = status
        if error_msg is not None:
            doc.error_msg = error_msg
        if chunk_count is not None:
            doc.chunk_count = chunk_count
        db.commit()


async def run_pipeline(document_id: str, file_path: str, source_type: str, source_info: dict, db: Session):
    """
    전체 처리 파이프라인 실행
    참고: design.md 섹션 5-1
    """
    try:
        # 1. Parse
        _update_status(db, document_id, "processing")
        elements = await parser.parse(file_path, source_type)

        # 2. Clean
        cleaned_text = cleaner.clean(elements)
        if not cleaned_text.strip():
            _update_status(db, document_id, "error", error_msg="파싱 결과가 비어 있습니다.")
            return

        # 3. Metadata 추출 (업체, 부서, 작성자 정보 추가)
        doc_record = db.query(Document).filter(Document.id == document_id).first()
        user_info = {}
        if doc_record and doc_record.owner:
            user_info = {
                "company_code": doc_record.owner.company_code or "",
                "department":   doc_record.owner.department or "",
                "author_id":    doc_record.owner.id,
                "author_name":  doc_record.owner.name,
                "connection_id": doc_record.connection_id or ""
            }

        metadata = cleaner.extract_metadata({
            **source_info, 
            "document_id": document_id,
            **user_info
        })

        # 4. Chunk
        chunks = await chunker.split(cleaned_text)
        if not chunks:
            _update_status(db, document_id, "error", error_msg="청킹 결과가 비어 있습니다.")
            return

        # 5. Contextual Retrieval (엔스로픽 방식) - 추가
        # 문서 전체 요약 생성
        doc_summary = await refiner.generate_doc_summary(cleaned_text)
        if doc_summary:
            # 각 청크에 맥락 꼬리표 붙이기
            chunks = await refiner.contextualize_chunks(
                chunks=chunks, 
                doc_title=metadata.get("title", "Untitled"), 
                doc_summary=doc_summary
            )

        # 7. Embed + Store
        count = embedder.embed_and_store(document_id, chunks, metadata, db)

        # 7. 완료
        _update_status(db, document_id, "done", chunk_count=count)

    except Exception as e:
        _update_status(db, document_id, "error", error_msg=str(e))


def compute_file_hash(file_path: str) -> str:
    """MD5 해시로 중복 감지"""
    h = hashlib.md5()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()
