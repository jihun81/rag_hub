from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import ssl
import nltk

import logging
import warnings

# SSL 인증서 검사 생략 설정 (NLTK 데이터 다운로드용)
try:
    _create_unverified_https_context = ssl._create_unverified_context
except AttributeError:
    pass
else:
    ssl._create_default_https_context = _create_unverified_https_context

# 불필요한 경고 로그 억제
logging.getLogger("pdfminer").setLevel(logging.ERROR)
logging.getLogger("unstructured").setLevel(logging.ERROR)
# Pydantic 관련 경고 무시
warnings.filterwarnings("ignore", category=UserWarning, module="pydantic")

from backend.core.config import settings
from backend.db.database import create_tables
from backend.routers import documents, pipeline, connectors, rag, auth, users, board, admin, connections


@asynccontextmanager
async def lifespan(app: FastAPI):
    """앱 시작 시 DB 테이블 생성 및 NLTK 데이터 다운로드"""
    create_tables()
    # 필요한 NLTK 데이터 다운로드
    nltk.download('averaged_perceptron_tagger_eng')
    nltk.download('punkt_tab')
    yield


app = FastAPI(
    title="RAG Knowledge Hub API",
    description="다양한 소스를 수집·정제하여 RAG 벡터 DB에 저장하는 지식 허브",
    version="0.1.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(users.router, prefix="/users", tags=["users"])
app.include_router(admin.router, prefix="/admin", tags=["admin"])
app.include_router(connections.router, prefix="/connections", tags=["connections"])
app.include_router(documents.router)
app.include_router(pipeline.router)
app.include_router(connectors.router)
app.include_router(rag.router)
app.include_router(board.router)


@app.get("/health")
def health():
    return {"status": "ok", "version": "0.1.0"}


@app.get("/")
def root():
    return {
        "name": "RAG Knowledge Hub",
        "docs": "/docs",
        "health": "/health"
    }
