from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    # ─── OpenAI ───────────────────────────
    openai_api_key: str = ""
    openai_embedding_model: str = "text-embedding-3-small"
    openai_model: str = "gpt-4o"

    # ─── Anthropic ────────────────────────
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-4-6"

    # ─── ChromaDB ─────────────────────────
    chroma_db_path: str = "./chroma_db"
    chroma_host: str = ""  # 외부 서버 사용 시 설정 (예: "1.2.3.4")
    chroma_port: int = 8000
    chroma_collection: str = "rag_documents"
    chroma_tenant: str = "default_tenant"
    chroma_database: str = "default_database"
    chroma_api_key: str = ""

    # ─── SQLite ───────────────────────────
    database_url: str = "sqlite:///./rag_hub.db"

    # ─── Notion ───────────────────────────
    notion_api_key: str = ""

    # ─── Google ───────────────────────────
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:3000/api/auth/google/callback"

    # ─── 파이프라인 설정 ────────────────────
    max_file_size_mb: int = 50
    max_chunk_size_tokens: int = 512
    chunk_overlap_tokens: int = 50
    hyde_max_chunks: int = 200
    batch_embed_size: int = 100

    # ─── 파일 업로드 경로 ───────────────────
    upload_dir: str = "./uploads"

    # ─── 서버 ─────────────────────────────
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001"
    ]
    anon_telemetry: bool = False

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

# 업로드 디렉토리 생성
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
Path(settings.chroma_db_path).mkdir(parents=True, exist_ok=True)
