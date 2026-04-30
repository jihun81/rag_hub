from datetime import datetime
from uuid import uuid4
from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, JSON, ForeignKey
from sqlalchemy.orm import relationship
from backend.db.database import Base


class Company(Base):
    __tablename__ = "companies"

    code       = Column(String, primary_key=True)  # 업체코드 (예: CO001)
    name       = Column(String, nullable=False)    # 업체명
    created_at = Column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="company_ref")


class User(Base):
    __tablename__ = "users"

    id               = Column(String, primary_key=True, default=lambda: str(uuid4()))
    username         = Column(String, unique=True, index=True, nullable=False)
    hashed_password  = Column(String, nullable=False)
    name             = Column(String, nullable=False)
    company_code     = Column(String, ForeignKey("companies.code"), nullable=True) # 업체코드 FK
    department       = Column(String, nullable=True)
    role             = Column(String, default="user") # "admin" | "user"
    created_at       = Column(DateTime, default=datetime.utcnow)
    updated_at       = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    company_ref = relationship("Company", back_populates="users")
    documents = relationship("Document", back_populates="owner")
    connections = relationship("Connection", back_populates="owner")


class Connection(Base):
    __tablename__ = "connections"

    id          = Column(String, primary_key=True, default=lambda: str(uuid4()))
    name        = Column(String, nullable=False)    # 커넥션 이름
    description = Column(String, nullable=True)     # 설명
    owner_id    = Column(String, ForeignKey("users.id"), nullable=False)
    created_at  = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="connections")
    documents = relationship("Document", back_populates="connection")


class Document(Base):
    __tablename__ = "documents"

    id            = Column(String, primary_key=True, default=lambda: str(uuid4()))
    title         = Column(String, nullable=False)
    source_type   = Column(String, nullable=False)   # "file" | "notion" | "gmail" | "url"
    source_id     = Column(String, nullable=True)    # 원본 소스의 ID
    file_type     = Column(String, nullable=True)    # "pdf" | "docx" | "xlsx" | "pptx" | "txt"
    file_path     = Column(String, nullable=True)    # 업로드된 파일 경로
    file_hash     = Column(String, nullable=True)    # MD5 해시 (중복 감지)
    file_size     = Column(Integer, nullable=True)   # bytes
    author        = Column(String, nullable=True)
    tags          = Column(JSON, default=list)
    status        = Column(String, default="pending")  # pending|processing|done|error
    error_msg     = Column(String, nullable=True)
    chunk_count   = Column(Integer, default=0)
    owner_id      = Column(String, ForeignKey("users.id"), nullable=True)
    connection_id = Column(String, ForeignKey("connections.id"), nullable=True) # 커넥션 ID FK
    created_at    = Column(DateTime, default=datetime.utcnow)
    updated_at    = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    chunks = relationship("Chunk", back_populates="document", cascade="all, delete-orphan")
    owner = relationship("User", back_populates="documents")
    connection = relationship("Connection", back_populates="documents")


class Chunk(Base):
    __tablename__ = "chunks"

    id          = Column(String, primary_key=True, default=lambda: str(uuid4()))
    document_id = Column(String, ForeignKey("documents.id"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    content     = Column(Text, nullable=False)
    rewritten   = Column(Text, nullable=True)    # HyDE 재작성본
    token_count = Column(Integer, nullable=True)
    chroma_id   = Column(String, nullable=True)  # ChromaDB 내 ID
    created_at  = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="chunks")


class ConnectorConfig(Base):
    __tablename__ = "connector_configs"

    id           = Column(String, primary_key=True, default=lambda: str(uuid4()))
    connector    = Column(String, nullable=False)   # "notion" | "gmail"
    is_active    = Column(Boolean, default=False)
    config_json  = Column(JSON, default=dict)       # API 키, 범위 설정
    last_sync_at = Column(DateTime, nullable=True)
    created_at   = Column(DateTime, default=datetime.utcnow)


class Post(Base):
    __tablename__ = "posts"

    id         = Column(String, primary_key=True, default=lambda: str(uuid4()))
    title      = Column(String, nullable=False)
    content    = Column(Text, nullable=False)
    author_id  = Column(String, nullable=False)   # 작성자 username
    tags       = Column(JSON, default=list)
    view_count = Column(Integer, default=0)
    in_rag     = Column(Boolean, default=False)   # RAG에 추가 여부
    doc_id     = Column(String, nullable=True)    # 연결된 Document ID
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
