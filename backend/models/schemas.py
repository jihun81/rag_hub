from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel


# ─── Auth & User ──────────────────────────────────────────────────────────────

# ─── Company ──────────────────────────────────────────────────────────────────

class CompanyBase(BaseModel):
    code: str
    name: str

class CompanyCreate(CompanyBase):
    pass

class CompanyResponse(CompanyBase):
    created_at: datetime
    class Config:
        from_attributes = True


# ─── Auth & User ──────────────────────────────────────────────────────────────

class UserBase(BaseModel):
    username: str
    name: str
    company_code: Optional[str] = None
    department: Optional[str] = None
    role: str = "user"

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ─── Connection ───────────────────────────────────────────────────────────────

class ConnectionBase(BaseModel):
    name: str
    description: Optional[str] = None

class ConnectionCreate(ConnectionBase):
    pass

class ConnectionResponse(ConnectionBase):
    id: str
    owner_id: str
    created_at: datetime
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None

# ─── Document ────────────────────────────────────────────────────────────────

class DocumentResponse(BaseModel):
    id: str
    title: str
    source_type: str
    source_id: Optional[str] = None
    file_type: Optional[str] = None
    file_size: Optional[int] = None
    author: Optional[str] = None
    tags: list[str] = []
    status: str
    error_msg: Optional[str] = None
    chunk_count: int
    owner_id: Optional[str] = None
    connection_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentListResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
    page: int
    size: int


# ─── Chunk ───────────────────────────────────────────────────────────────────

class ChunkResponse(BaseModel):
    id: str
    chunk_index: int
    content: str
    rewritten: Optional[str] = None
    token_count: Optional[int] = None

    class Config:
        from_attributes = True


class DocumentDetailResponse(DocumentResponse):
    chunks: list[ChunkResponse] = []


# ─── Pipeline ────────────────────────────────────────────────────────────────

class PipelineStatus(BaseModel):
    document_id: str
    status: str
    progress: int  # 0-100
    message: Optional[str] = None


# ─── RAG ─────────────────────────────────────────────────────────────────────

class QueryRequest(BaseModel):
    question: str
    top_k: int = 5
    filters: Optional[dict[str, Any]] = None
    search_mode: str = "vector"  # "vector" or "hybrid"


class SourceItem(BaseModel):
    document_id: str
    title: str
    chunk_index: int
    content: str
    score: float


class QueryResponse(BaseModel):
    answer: str
    sources: list[SourceItem]


class RAGStats(BaseModel):
    total_chunks: int
    total_docs: int


# ─── Connector ───────────────────────────────────────────────────────────────

class ConnectorResponse(BaseModel):
    id: str
    connector: str
    is_active: bool
    last_sync_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class NotionConnectRequest(BaseModel):
    token: str


class NotionSyncRequest(BaseModel):
    database_id: str


class GmailSyncRequest(BaseModel):
    query: str = "label:inbox"
    max_results: int = 50


class SyncResult(BaseModel):
    synced: int
    new_docs: int
    errors: int = 0


# ─── Board ────────────────────────────────────────────────────────────────────

class PostCreate(BaseModel):
    title: str
    content: str
    tags: list[str] = []

class PostUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[list[str]] = None

class PostResponse(BaseModel):
    id: str
    title: str
    content: str
    author_id: str
    tags: list[str]
    view_count: int
    in_rag: bool
    doc_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class PostListResponse(BaseModel):
    items: list[PostResponse]
    total: int
    page: int
    size: int
