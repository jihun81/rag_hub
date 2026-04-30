import json
import tempfile
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.models.document import ConnectorConfig, Document
from backend.models.schemas import (
    ConnectorResponse, NotionConnectRequest, NotionSyncRequest,
    GmailSyncRequest, SyncResult
)
from backend.services.connectors.notion_connector import NotionConnector
from backend.services.connectors.gmail_connector import GmailConnector
from backend.services.connectors.outlook_connector import OutlookConnector
from backend.services.pipeline import run_pipeline, compute_file_hash
from backend.core.config import settings

router = APIRouter(prefix="/connectors", tags=["connectors"])


def _get_or_create_connector(db: Session, connector_name: str) -> ConnectorConfig:
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == connector_name).first()
    if not cfg:
        cfg = ConnectorConfig(connector=connector_name)
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


@router.get("", response_model=list[ConnectorResponse])
def list_connectors(db: Session = Depends(get_db)):
    return db.query(ConnectorConfig).all()


# ─── Notion ──────────────────────────────────────────────────────────────────

@router.post("/notion/connect")
def connect_notion(request: NotionConnectRequest, db: Session = Depends(get_db)):
    """노션 API 토큰 연결"""
    connector = NotionConnector(request.token)
    if not connector.test_connection():
        raise HTTPException(400, "노션 연결에 실패했습니다. API 토큰을 확인하세요.")

    databases = connector.list_databases()

    cfg = _get_or_create_connector(db, "notion")
    cfg.config_json = {"token": request.token}
    cfg.is_active = True
    db.commit()

    return {"ok": True, "databases": databases}


@router.post("/notion/sync", response_model=SyncResult)
def sync_notion(
    request: NotionSyncRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """노션 데이터베이스 수동 동기화"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")

    token = cfg.config_json.get("token", "")
    connector = NotionConnector(token)
    pages = connector.sync_database(request.database_id)

    new_count, synced = 0, 0
    for page_data in pages:
        existing = db.query(Document).filter(
            Document.source_id == page_data["source_id"]
        ).first()
        if existing:
            synced += 1
            continue

        # 임시 파일에 콘텐츠 저장
        tmp = Path(settings.upload_dir) / f"notion_{page_data['source_id']}.txt"
        tmp.write_text(page_data["content"], encoding="utf-8")

        doc = Document(
            title=page_data["title"],
            source_type="notion",
            source_id=page_data["source_id"],
            file_path=str(tmp),
            file_type="txt",
            author=page_data.get("author", ""),
            status="pending"
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        source_info = {
            "title": doc.title,
            "source_type": "notion",
            "file_type": "txt",
            "author": doc.author,
            "created_at": page_data.get("created_at", ""),
            "document_id": doc.id
        }
        background_tasks.add_task(run_pipeline, doc.id, str(tmp), "notion", source_info, db)
        new_count += 1
        synced += 1

    from datetime import datetime
    cfg.last_sync_at = datetime.utcnow()
    db.commit()

    return SyncResult(synced=synced, new_docs=new_count)


# ─── Gmail ────────────────────────────────────────────────────────────────────

@router.post("/gmail/connect")
def connect_gmail(request: dict, db: Session = Depends(get_db)):
    """Gmail 커넥터 활성화 및 구성 정보 저장"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    
    credentials = {
        "client_id": request.get("client_id"),
        "client_secret": request.get("client_secret"),
        "redirect_uri": request.get("redirect_uri")
    }

    if not cfg:
        cfg = ConnectorConfig(connector="gmail", config_json={"credentials": credentials}, is_active=True)
        db.add(cfg)
    else:
        config = cfg.config_json or {}
        config["credentials"] = credentials
        cfg.config_json = config
        cfg.is_active = True
    
    db.commit()

    # 토큰이 없는 경우 인증 URL 반환
    if not cfg.config_json.get("access_token"):
        connector = GmailConnector(json.dumps(cfg.config_json))
        return {"ok": True, "auth_url": connector.get_auth_url()}
    
    return {"ok": True}


@router.post("/gmail/callback")
def gmail_callback(request: dict, db: Session = Depends(get_db)):
    """OAuth 콜백 처리 및 토큰 저장"""
    code = request.get("code")
    if not code:
        raise HTTPException(400, "인증 코드가 없습니다.")

    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    if not cfg:
        raise HTTPException(400, "커넥터 설정이 존재하지 않습니다.")

    connector = GmailConnector(json.dumps(cfg.config_json))
    tokens = connector.exchange_code(code)
    
    # 설정 정보에 토큰 추가 저장
    config = cfg.config_json or {}
    config.update(tokens)
    cfg.config_json = config
    db.commit()
    
    return {"ok": True}

@router.post("/gmail/sync", response_model=SyncResult)
def sync_gmail(
    request: GmailSyncRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """Gmail 수동 동기화"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Gmail이 연결되지 않았습니다.")

    credentials_json = json.dumps(cfg.config_json.get("credentials", {}))
    connector = GmailConnector(credentials_json)
    emails = connector.sync_emails(query=request.query, max_results=request.max_results)

    new_count, synced = 0, 0
    for email_data in emails:
        existing = db.query(Document).filter(
            Document.source_id == email_data["source_id"]
        ).first()
        if existing:
            synced += 1
            continue

        tmp = Path(settings.upload_dir) / f"gmail_{email_data['source_id']}.txt"
        tmp.write_text(email_data["content"], encoding="utf-8")

        doc = Document(
            title=email_data["title"],
            source_type="gmail",
            source_id=email_data["source_id"],
            file_path=str(tmp),
            file_type="txt",
            author=email_data.get("author", ""),
            status="pending"
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        source_info = {
            "title": doc.title,
            "source_type": "gmail",
            "file_type": "txt",
            "author": doc.author,
            "created_at": email_data.get("created_at", ""),
            "document_id": doc.id
        }
        background_tasks.add_task(run_pipeline, doc.id, str(tmp), "gmail", source_info, db)
        new_count += 1
        synced += 1

    from datetime import datetime
    cfg.last_sync_at = datetime.utcnow()
    db.commit()

    return SyncResult(synced=synced, new_docs=new_count)


@router.delete("/{connector_name}")
def disconnect(connector_name: str, db: Session = Depends(get_db)):
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == connector_name).first()
    if not cfg:
        raise HTTPException(404, "커넥터를 찾을 수 없습니다.")
    cfg.is_active = False
    cfg.config_json = {}
    db.commit()
    return {"ok": True}


# ─── Notion 목록/상세/처리 ────────────────────────────────────────────────────

@router.get("/notion/databases")
def get_notion_databases(db: Session = Depends(get_db)):
    """Notion 데이터베이스 목록 조회"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")
    connector = NotionConnector(cfg.config_json.get("token", ""))
    return {"databases": connector.list_databases()}


@router.get("/notion/pages")
def get_notion_pages(database_id: str, db: Session = Depends(get_db)):
    """Notion 데이터베이스의 페이지 목록"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")
    connector = NotionConnector(cfg.config_json.get("token", ""))
    pages = connector.list_pages(database_id)
    for p in pages:
        existing = db.query(Document).filter(Document.source_id == p["id"]).first()
        p["in_rag"] = existing is not None
    return {"pages": pages}


@router.get("/notion/page/{page_id}")
def get_notion_page_detail(page_id: str, db: Session = Depends(get_db)):
    """Notion 페이지 상세 내용 (미리보기용)"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")
    connector = NotionConnector(cfg.config_json.get("token", ""))
    content = connector.get_page_content(page_id)
    return {"content": content}


@router.post("/notion/page/{page_id}/process")
def process_notion_page(
    page_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """단일 Notion 페이지를 RAG 파이프라인으로 처리"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")

    existing = db.query(Document).filter(Document.source_id == page_id).first()
    if existing:
        raise HTTPException(400, "이미 처리된 페이지입니다.")

    connector = NotionConnector(cfg.config_json.get("token", ""))
    page_data = connector.get_page_as_document(page_id)

    tmp = Path(settings.upload_dir) / f"notion_{page_id}.txt"
    tmp.write_text(page_data["content"], encoding="utf-8")

    doc = Document(
        title=page_data["title"],
        source_type="notion",
        source_id=page_id,
        file_path=str(tmp),
        file_type="txt",
        author=page_data.get("author", ""),
        status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {
        "title": doc.title,
        "source_type": "notion",
        "file_type": "txt",
        "author": doc.author,
        "document_id": doc.id,
    }
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "notion", source_info, db)
    return {"ok": True, "doc_id": doc.id}


# ─── Gmail 목록/상세/처리 ─────────────────────────────────────────────────────

@router.get("/gmail/messages")
def get_gmail_messages(
    q: str = "label:inbox",
    max_results: int = 20,
    db: Session = Depends(get_db),
):
    """Gmail 메시지 목록 조회"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Gmail이 연결되지 않았습니다.")
    credentials_json = json.dumps(cfg.config_json.get("credentials", {}))
    connector = GmailConnector(credentials_json)
    messages = connector.list_messages(query=q, max_results=max_results)
    for m in messages:
        existing = db.query(Document).filter(Document.source_id == m["id"]).first()
        m["in_rag"] = existing is not None
    return {"messages": messages}


@router.get("/gmail/message/{msg_id}")
def get_gmail_message_detail(msg_id: str, db: Session = Depends(get_db)):
    """Gmail 메시지 상세"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Gmail이 연결되지 않았습니다.")
    credentials_json = json.dumps(cfg.config_json.get("credentials", {}))
    connector = GmailConnector(credentials_json)
    return connector.get_message_detail(msg_id)


@router.post("/gmail/message/{msg_id}/process")
def process_gmail_message(
    msg_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """단일 Gmail 메시지를 RAG 파이프라인으로 처리"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Gmail이 연결되지 않았습니다.")

    existing = db.query(Document).filter(Document.source_id == msg_id).first()
    if existing:
        raise HTTPException(400, "이미 처리된 메시지입니다.")

    credentials_json = json.dumps(cfg.config_json.get("credentials", {}))
    connector = GmailConnector(credentials_json)
    email_data = connector.get_message_detail(msg_id)

    tmp = Path(settings.upload_dir) / f"gmail_{msg_id}.txt"
    tmp.write_text(email_data.get("content", ""), encoding="utf-8")

    doc = Document(
        title=email_data.get("subject", "제목 없음"),
        source_type="gmail",
        source_id=msg_id,
        file_path=str(tmp),
        file_type="txt",
        author=email_data.get("from", ""),
        status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {
        "title": doc.title,
        "source_type": "gmail",
        "file_type": "txt",
        "author": doc.author,
        "document_id": doc.id,
    }
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "gmail", source_info, db)
    return {"ok": True, "doc_id": doc.id}


# ─── Outlook ──────────────────────────────────────────────────────────────────

@router.post("/outlook/connect")
def connect_outlook(request: dict, db: Session = Depends(get_db)):
    """Outlook 커넥터 활성화 및 Azure 앱 구성 정보 저장"""
    credentials = {
        "client_id": request.get("client_id"),
        "client_secret": request.get("client_secret"),
        "redirect_uri": request.get("redirect_uri"),
    }

    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "outlook").first()
    if not cfg:
        cfg = ConnectorConfig(connector="outlook", config_json={"credentials": credentials}, is_active=True)
        db.add(cfg)
    else:
        config = cfg.config_json or {}
        config["credentials"] = credentials
        cfg.config_json = config
        cfg.is_active = True

    db.commit()

    # 토큰이 없으면 인증 URL 반환
    if not cfg.config_json.get("access_token"):
        connector = OutlookConnector(json.dumps({**credentials}))
        return {"ok": True, "auth_url": connector.get_auth_url()}

    return {"ok": True}


@router.post("/outlook/callback")
def outlook_callback(request: dict, db: Session = Depends(get_db)):
    """Microsoft OAuth 콜백 처리 및 토큰 저장"""
    code = request.get("code")
    if not code:
        raise HTTPException(400, "인증 코드가 없습니다.")

    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "outlook").first()
    if not cfg:
        raise HTTPException(400, "커넥터 설정이 존재하지 않습니다.")

    creds = cfg.config_json.get("credentials", {})
    connector = OutlookConnector(json.dumps(creds))
    tokens = connector.exchange_code(code)

    config = cfg.config_json or {}
    config.update(tokens)
    cfg.config_json = config
    db.commit()

    return {"ok": True}


@router.get("/outlook/messages")
def get_outlook_messages(
    search: str = "",
    max_results: int = 20,
    db: Session = Depends(get_db),
):
    """Outlook 메시지 목록 조회"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "outlook").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Outlook이 연결되지 않았습니다.")

    creds = {**cfg.config_json.get("credentials", {}), **{
        "access_token": cfg.config_json.get("access_token"),
        "refresh_token": cfg.config_json.get("refresh_token"),
    }}
    connector = OutlookConnector(json.dumps(creds))
    messages = connector.list_messages(search=search, max_results=max_results)

    for m in messages:
        existing = db.query(Document).filter(Document.source_id == m["id"]).first()
        m["in_rag"] = existing is not None

    # 갱신된 토큰 저장
    if connector.creds.get("access_token") != cfg.config_json.get("access_token"):
        config = cfg.config_json or {}
        config["access_token"] = connector.creds.get("access_token")
        cfg.config_json = config
        db.commit()

    return {"messages": messages}


@router.get("/outlook/message/{msg_id}")
def get_outlook_message_detail(msg_id: str, db: Session = Depends(get_db)):
    """Outlook 메시지 상세"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "outlook").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Outlook이 연결되지 않았습니다.")

    creds = {**cfg.config_json.get("credentials", {}), **{
        "access_token": cfg.config_json.get("access_token"),
        "refresh_token": cfg.config_json.get("refresh_token"),
    }}
    connector = OutlookConnector(json.dumps(creds))
    return connector.get_message_detail(msg_id)


@router.post("/outlook/message/{msg_id}/process")
def process_outlook_message(
    msg_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """단일 Outlook 메시지를 RAG 파이프라인으로 처리"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "outlook").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Outlook이 연결되지 않았습니다.")

    existing = db.query(Document).filter(Document.source_id == msg_id).first()
    if existing:
        raise HTTPException(400, "이미 처리된 메시지입니다.")

    creds = {**cfg.config_json.get("credentials", {}), **{
        "access_token": cfg.config_json.get("access_token"),
        "refresh_token": cfg.config_json.get("refresh_token"),
    }}
    connector = OutlookConnector(json.dumps(creds))
    email_data = connector.get_message_as_document(msg_id)

    tmp = Path(settings.upload_dir) / f"outlook_{msg_id}.txt"
    tmp.write_text(email_data.get("content", ""), encoding="utf-8")

    doc = Document(
        title=email_data.get("title", "제목 없음"),
        source_type="outlook",
        source_id=msg_id,
        file_path=str(tmp),
        file_type="txt",
        author=email_data.get("author", ""),
        status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {
        "title": doc.title,
        "source_type": "outlook",
        "file_type": "txt",
        "author": doc.author,
        "document_id": doc.id,
    }
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "outlook", source_info, db)
    return {"ok": True, "doc_id": doc.id}
