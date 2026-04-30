from __future__ import annotations
import chromadb
from typing import Optional, Any
from backend.core.config import settings

_client: Any = None
_collection: Any = None


def get_chroma_client() -> Any:
    """
    ChromaDB 클라이언트 반환.
    - CHROMA_HOST 가 있으면: 외부 ChromaDB 서버(HttpClient) 사용.
    - 없으면: 로컬 PersistentClient(chroma_db_path) 사용.
    임베딩 저장/삭제, AI 탐색(벡터·키워드 검색) 모두 이 클라이언트의 get_collection()을 통해 동일 연결 사용.
    """
    global _client
    if _client is None:
        host = settings.chroma_host.strip() if settings.chroma_host else ""
        # 텔레메트리 비활성화 (ClientStartEvent capture() 시그니처 오류 방지)
        base_settings = chromadb.config.Settings(anonymized_telemetry=False)
        if host:
            # 외부 서버 접속 (HTTP)
            client_settings = base_settings
            if settings.chroma_api_key:
                # 토큰 기반 인증 설정 (ChromaDB 0.4.x+ 공식 방식)
                client_settings = chromadb.config.Settings(
                    anonymized_telemetry=False,
                    chroma_client_auth_provider="chromadb.auth.token_authn.TokenAuthClientProvider",
                    chroma_client_auth_credentials=settings.chroma_api_key
                )
            _client = chromadb.HttpClient(
                host=host,
                port=settings.chroma_port,
                tenant=settings.chroma_tenant,
                database=settings.chroma_database,
                settings=client_settings
            )
        else:
            # 로컬 파일 저장
            _client = chromadb.PersistentClient(path=settings.chroma_db_path, settings=base_settings)
    return _client


class ChromaVersionMismatchError(RuntimeError):
    """ChromaDB 클라이언트와 서버 버전 불일치 시 발생"""


def get_collection():
    global _collection
    if _collection is None:
        client = get_chroma_client()
        
        # 임베딩 함수 명시 (OpenAI 1536 차원)
        embedding_function = None
        if settings.openai_api_key:
            from chromadb.utils import embedding_functions
            embedding_function = embedding_functions.OpenAIEmbeddingFunction(
                api_key=settings.openai_api_key,
                model_name=settings.openai_embedding_model
            )
        
        try:
            _collection = client.get_or_create_collection(
                name=settings.chroma_collection,
                metadata={"hnsw:space": "cosine"},
                embedding_function=embedding_function
            )
        except KeyError as e:
            if e.args and e.args[0] == "_type":
                raise ChromaVersionMismatchError(
                    "ChromaDB 클라이언트와 HTTP 서버 버전이 맞지 않습니다. "
                    "해결 방법 (택 1): (1) 서버가 1.x이면 클라이언트를 맞추기: pip install \"chromadb>=1.0.7\" "
                    "(2) 서버를 0.5.x로 맞추기 (Docker 이미지 태그 등) "
                    "(3) 외부 서버 없이 로컬만 사용: .env에서 CHROMA_HOST 를 비우고 chroma_db 로컬 경로만 사용."
                ) from e
            raise
    return _collection


def reset_collection():
    """컬렉션 초기화 (테스트/개발용)"""
    global _collection
    client = get_chroma_client()
    try:
        client.delete_collection(settings.chroma_collection)
    except Exception:
        pass
    _collection = None
    return get_collection()
