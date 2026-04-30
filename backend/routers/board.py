from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.models.document import Post, Document
from backend.models.schemas import PostCreate, PostUpdate, PostResponse, PostListResponse
from backend.core.security import get_current_user
from backend.services.pipeline import run_pipeline
from backend.core.config import settings

router = APIRouter(prefix="/board", tags=["board"])


@router.get("", response_model=PostListResponse)
def list_posts(
    page: int = 1,
    size: int = 20,
    search: str = "",
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    query = db.query(Post)
    if search:
        query = query.filter(
            Post.title.contains(search) | Post.content.contains(search)
        )
    total = query.count()
    items = query.order_by(Post.created_at.desc()).offset((page - 1) * size).limit(size).all()
    return PostListResponse(items=items, total=total, page=page, size=size)


@router.post("", response_model=PostResponse)
def create_post(
    data: PostCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    post = Post(
        title=data.title,
        content=data.content,
        tags=data.tags,
        author_id=current_user.username,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


@router.get("/{post_id}", response_model=PostResponse)
def get_post(
    post_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")
    post.view_count += 1
    db.commit()
    db.refresh(post)
    return post


@router.put("/{post_id}", response_model=PostResponse)
def update_post(
    post_id: str,
    data: PostUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")
    if post.author_id != current_user.username and current_user.role != "admin":
        raise HTTPException(403, "수정 권한이 없습니다.")
    if data.title is not None:
        post.title = data.title
    if data.content is not None:
        post.content = data.content
    if data.tags is not None:
        post.tags = data.tags
    db.commit()
    db.refresh(post)
    return post


@router.delete("/{post_id}")
def delete_post(
    post_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")
    if post.author_id != current_user.username and current_user.role != "admin":
        raise HTTPException(403, "삭제 권한이 없습니다.")
    db.delete(post)
    db.commit()
    return {"ok": True}


@router.post("/{post_id}/process")
def process_post(
    post_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """게시글을 RAG 파이프라인으로 처리"""
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")
    if post.in_rag:
        raise HTTPException(400, "이미 RAG에 추가된 게시글입니다.")

    tmp = Path(settings.upload_dir) / f"board_{post.id}.txt"
    tmp.write_text(f"{post.title}\n\n{post.content}", encoding="utf-8")

    doc = Document(
        title=post.title,
        source_type="board",
        source_id=post.id,
        file_path=str(tmp),
        file_type="txt",
        author=post.author_id,
        tags=post.tags,
        status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {
        "title": post.title,
        "source_type": "board",
        "file_type": "txt",
        "author": post.author_id,
        "document_id": doc.id,
    }
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "board", source_info, db)

    post.in_rag = True
    post.doc_id = doc.id
    db.commit()

    return {"ok": True, "doc_id": doc.id}
