# Design: RAG Knowledge Hub

> **Feature ID**: rag-knowledge-hub
> **작성일**: 2026-02-20
> **Phase**: Design
> **참고 Plan**: `docs/01-plan/features/rag-knowledge-hub.plan.md`
> **참고 Skills**: `.claude/skills/tech-stack.md`, `data-preprocessing.md`, `roadmap.md`, `prompts.md`, `design-guide.md`

---

## 1. 시스템 아키텍처

```
┌─────────────────────────────────────────────────────────────────┐
│                     NEXT.JS FRONTEND (port 3000)                 │
│  ┌──────────┐  ┌──────────────┐  ┌──────────┐  ┌────────────┐  │
│  │  홈 페이지  │  │  문서 허브    │  │ 문서 탐색 │  │  RAG 채팅  │  │
│  │ /         │  │ /hub         │  │ /explore │  │ /chat      │  │
│  └──────────┘  └──────────────┘  └──────────┘  └────────────┘  │
└───────────────────────────┬─────────────────────────────────────┘
                             │ HTTP/SSE
┌───────────────────────────▼─────────────────────────────────────┐
│                    FASTAPI BACKEND (port 8000)                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  /documents  │  │  /connectors │  │  /rag                │  │
│  │  (CRUD)      │  │  (Notion,    │  │  (query, stream)     │  │
│  │              │  │   Gmail)     │  │                      │  │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬───────────┘  │
│         │                 │                       │              │
│  ┌──────▼─────────────────▼───────────────────────▼───────────┐ │
│  │              PROCESSING PIPELINE                            │ │
│  │  Parser → Cleaner → Chunker → Refiner → Embedder           │ │
│  └─────────────────────────────┬───────────────────────────────┘ │
└────────────────────────────────┼────────────────────────────────┘
                                 │
┌────────────────────────────────▼────────────────────────────────┐
│                      STORAGE LAYER                               │
│  ┌──────────────────┐          ┌──────────────────────────────┐ │
│  │  ChromaDB         │          │  SQLite (메타데이터 DB)       │ │
│  │  (벡터 저장소)    │          │  documents / chunks / jobs   │ │
│  └──────────────────┘          └──────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. 디렉토리 구조

```
rag-knowledge-hub/
│
├── frontend/                          # Next.js 14 App Router
│   ├── app/
│   │   ├── layout.tsx                 # 루트 레이아웃 (Inter 폰트, 테마)
│   │   ├── page.tsx                   # 홈/랜딩 페이지
│   │   ├── hub/
│   │   │   └── page.tsx               # 문서 허브 (사이드바 레이아웃)
│   │   ├── explore/
│   │   │   └── page.tsx               # 문서 탐색 (카드 그리드)
│   │   ├── chat/
│   │   │   └── page.tsx               # RAG 채팅 인터페이스
│   │   └── api/                       # Next.js API Routes (프록시)
│   │       └── proxy/[...path]/route.ts
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Navbar.tsx             # 상단 네비게이션 (stitch/home_page 참조)
│   │   │   ├── Sidebar.tsx            # 좌측 사이드바 (stitch/dashboard 참조)
│   │   │   └── Footer.tsx             # 하단 푸터
│   │   ├── document/
│   │   │   ├── DocumentCard.tsx       # 문서 카드 (stitch/public_board 참조)
│   │   │   ├── DocumentGrid.tsx       # 문서 그리드 (필터 포함)
│   │   │   ├── DocumentDetail.tsx     # 문서 상세 (청크 목록)
│   │   │   ├── ProcessingBadge.tsx    # 처리 상태 배지
│   │   │   └── FileUploader.tsx       # 드래그앤드롭 업로드
│   │   ├── connector/
│   │   │   ├── ConnectorCard.tsx      # 소스 연결 카드
│   │   │   ├── NotionSetup.tsx        # 노션 연결 설정
│   │   │   └── GmailSetup.tsx         # Gmail 연결 설정
│   │   ├── chat/
│   │   │   ├── ChatWindow.tsx         # 채팅 창
│   │   │   ├── MessageBubble.tsx      # 메시지 버블 (출처 포함)
│   │   │   ├── SourceCard.tsx         # 참조 문서 카드
│   │   │   └── QueryInput.tsx         # 질문 입력창
│   │   └── ui/                        # 공통 UI 컴포넌트
│   │       ├── Button.tsx
│   │       ├── Badge.tsx
│   │       ├── FilterTabs.tsx
│   │       └── LoadingSpinner.tsx
│   ├── lib/
│   │   ├── api.ts                     # FastAPI 클라이언트
│   │   └── types.ts                   # TypeScript 타입 정의
│   ├── tailwind.config.ts             # stitch 디자인 시스템 설정
│   └── next.config.ts
│
├── backend/                           # FastAPI (Python 3.10+)
│   ├── main.py                        # FastAPI 앱 진입점
│   ├── routers/
│   │   ├── documents.py               # 문서 CRUD API
│   │   ├── connectors.py              # 플랫폼 연결 API
│   │   ├── pipeline.py                # 처리 파이프라인 API
│   │   └── rag.py                     # RAG 검색/답변 API
│   ├── services/
│   │   ├── pipeline/
│   │   │   ├── parser.py              # 파일 파싱 (Unstructured.io)
│   │   │   ├── cleaner.py             # 텍스트 정제
│   │   │   ├── chunker.py             # 시맨틱 청킹
│   │   │   ├── refiner.py             # HyDE 재작성
│   │   │   └── embedder.py            # 임베딩 + ChromaDB 저장
│   │   ├── connectors/
│   │   │   ├── notion_connector.py    # 노션 API 연동
│   │   │   └── gmail_connector.py     # Gmail API 연동
│   │   └── rag_engine.py              # LlamaIndex RAG 검색
│   ├── models/
│   │   ├── document.py                # SQLAlchemy 모델
│   │   └── schemas.py                 # Pydantic 스키마
│   ├── db/
│   │   ├── database.py                # SQLite 연결
│   │   └── chroma.py                  # ChromaDB 클라이언트
│   └── core/
│       ├── config.py                  # 환경변수 설정
│       └── prompts.py                 # LLM 프롬프트 상수
│
├── .env                               # 환경변수
├── docker-compose.yml                 # 개발 환경 컨테이너
└── README.md
```

---

## 3. 데이터 모델

### 3-1. Document (SQLite)

```python
# backend/models/document.py

class Document(Base):
    __tablename__ = "documents"

    id          = Column(String, primary_key=True, default=lambda: str(uuid4()))
    title       = Column(String, nullable=False)
    source_type = Column(String, nullable=False)  # "file" | "notion" | "gmail" | "url"
    source_id   = Column(String, nullable=True)   # 원본 소스의 ID (notion page_id 등)
    file_type   = Column(String, nullable=True)   # "pdf" | "docx" | "xlsx" | "pptx" | "txt"
    file_path   = Column(String, nullable=True)   # 업로드 파일 경로
    file_hash   = Column(String, nullable=True)   # MD5 해시 (중복 감지)
    file_size   = Column(Integer, nullable=True)  # bytes
    author      = Column(String, nullable=True)
    tags        = Column(JSON, default=[])        # ["재무", "Q4"]
    status      = Column(String, default="pending")  # pending|processing|done|error
    error_msg   = Column(String, nullable=True)
    chunk_count = Column(Integer, default=0)
    created_at  = Column(DateTime, default=datetime.utcnow)
    updated_at  = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    chunks = relationship("Chunk", back_populates="document")
```

### 3-2. Chunk (SQLite)

```python
class Chunk(Base):
    __tablename__ = "chunks"

    id             = Column(String, primary_key=True, default=lambda: str(uuid4()))
    document_id    = Column(String, ForeignKey("documents.id"), nullable=False)
    chunk_index    = Column(Integer, nullable=False)   # 청크 순서
    content        = Column(Text, nullable=False)      # 원본 청크 텍스트
    rewritten      = Column(Text, nullable=True)       # HyDE 재작성본
    token_count    = Column(Integer, nullable=True)
    chroma_id      = Column(String, nullable=True)     # ChromaDB 내 ID
    created_at     = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="chunks")
```

### 3-3. ConnectorConfig (SQLite)

```python
class ConnectorConfig(Base):
    __tablename__ = "connector_configs"

    id           = Column(String, primary_key=True, default=lambda: str(uuid4()))
    connector    = Column(String, nullable=False)   # "notion" | "gmail"
    is_active    = Column(Boolean, default=False)
    config_json  = Column(JSON, default={})         # API 키, 범위 설정 등
    last_sync_at = Column(DateTime, nullable=True)
    created_at   = Column(DateTime, default=datetime.utcnow)
```

### 3-4. ChromaDB 컬렉션 스키마

```python
# collection name: "rag_documents"

# 저장 구조:
{
    "ids":        ["chunk-uuid-1", "chunk-uuid-2", ...],
    "documents":  ["청크 텍스트 내용...", ...],         # 임베딩 대상
    "metadatas":  [
        {
            "document_id":  "doc-uuid",
            "chunk_index":  0,
            "source_type":  "pdf",          # pdf | notion | gmail | url
            "title":        "문서 제목",
            "author":       "작성자",
            "tags":         "재무,Q4",       # 콤마 구분 문자열 (ChromaDB 제약)
            "created_at":   "2026-02-20",
            "file_type":    "pdf"
        },
        ...
    ]
}
```

### 3-5. Pydantic 응답 스키마

```python
# backend/models/schemas.py

class DocumentResponse(BaseModel):
    id: str
    title: str
    source_type: str
    file_type: Optional[str]
    author: Optional[str]
    tags: List[str]
    status: str
    chunk_count: int
    created_at: datetime

class ChunkResponse(BaseModel):
    id: str
    chunk_index: int
    content: str
    rewritten: Optional[str]
    token_count: Optional[int]

class QueryRequest(BaseModel):
    question: str
    top_k: int = 5
    filters: Optional[Dict[str, str]] = None  # {"source_type": "pdf"}

class QueryResponse(BaseModel):
    answer: str
    sources: List[SourceItem]

class SourceItem(BaseModel):
    document_id: str
    title: str
    chunk_index: int
    content: str      # 관련 청크 텍스트
    score: float      # 유사도 점수
```

---

## 4. API 엔드포인트 명세

### 4-1. 문서 관리 (`/documents`)

| Method | 경로 | 설명 | 요청 | 응답 |
|--------|------|------|------|------|
| `POST` | `/documents/upload` | 파일 업로드 + 파이프라인 시작 | `multipart/form-data` (file) | `DocumentResponse` |
| `GET` | `/documents` | 문서 목록 조회 | `?source_type=&status=&tags=&page=1&size=20` | `List[DocumentResponse]` |
| `GET` | `/documents/{id}` | 문서 상세 조회 | - | `DocumentResponse + chunks` |
| `DELETE` | `/documents/{id}` | 문서 삭제 (ChromaDB 포함) | - | `{"ok": true}` |
| `POST` | `/documents/{id}/reprocess` | 문서 재처리 요청 | - | `DocumentResponse` |

### 4-2. 처리 파이프라인 (`/pipeline`)

| Method | 경로 | 설명 | 응답 |
|--------|------|------|------|
| `GET` | `/pipeline/status/{doc_id}` | 처리 진행 상태 | `{"status": "processing", "progress": 65}` |
| `GET` | `/pipeline/jobs` | 진행 중인 작업 목록 | `List[JobStatus]` |

### 4-3. 커넥터 (`/connectors`)

| Method | 경로 | 설명 | 요청 | 응답 |
|--------|------|------|------|------|
| `GET` | `/connectors` | 연결된 소스 목록 | - | `List[ConnectorConfig]` |
| `POST` | `/connectors/notion/connect` | 노션 연결 | `{"token": "secret_..."}` | `{"ok": true, "pages": [...]}` |
| `POST` | `/connectors/notion/sync` | 노션 수동 동기화 | `{"database_id": "..."}` | `{"synced": 12, "new": 5}` |
| `POST` | `/connectors/gmail/connect` | Gmail OAuth 연결 | `{"code": "oauth_code"}` | `{"ok": true}` |
| `POST` | `/connectors/gmail/sync` | Gmail 수동 동기화 | `{"query": "label:inbox", "max": 50}` | `{"synced": 30, "new": 8}` |
| `DELETE` | `/connectors/{connector}` | 연결 해제 | - | `{"ok": true}` |

### 4-4. RAG 검색 (`/rag`)

| Method | 경로 | 설명 | 요청 | 응답 |
|--------|------|------|------|------|
| `POST` | `/rag/query` | RAG 질의 (일반) | `QueryRequest` | `QueryResponse` |
| `POST` | `/rag/stream` | RAG 스트리밍 응답 (SSE) | `QueryRequest` | `text/event-stream` |
| `GET` | `/rag/stats` | 벡터 DB 통계 | - | `{"total_chunks": 1234, "total_docs": 87}` |

---

## 5. 처리 파이프라인 상세 설계

### 5-1. 파이프라인 흐름

```python
# backend/services/pipeline/ 전체 흐름

async def run_pipeline(document_id: str, file_path: str, source_type: str):
    try:
        # 1. Parse
        update_status(document_id, "processing", progress=10)
        raw_elements = await parser.parse(file_path, source_type)

        # 2. Clean
        update_status(document_id, "processing", progress=25)
        cleaned_text = cleaner.clean(raw_elements)

        # 3. Structure (메타데이터 추출, 표 변환)
        update_status(document_id, "processing", progress=40)
        structured = cleaner.structure(cleaned_text)

        # 4. Chunk (시맨틱 청킹)
        update_status(document_id, "processing", progress=55)
        chunks = await chunker.split(structured)

        # 5. Rewrite (HyDE - 선택적)
        update_status(document_id, "processing", progress=70)
        if len(chunks) <= 200:  # 비용 제어: 200청크 이하만 HyDE 적용
            chunks = await refiner.rewrite(chunks)

        # 6. Embed + Store
        update_status(document_id, "processing", progress=85)
        await embedder.embed_and_store(document_id, chunks)

        # 7. 완료
        update_status(document_id, "done", chunk_count=len(chunks), progress=100)

    except Exception as e:
        update_status(document_id, "error", error_msg=str(e))
```

### 5-2. Parser (파일 파싱)

```python
# backend/services/pipeline/parser.py
# 참고: .claude/skills/roadmap.md Step 2

class DocumentParser:
    async def parse(self, file_path: str, source_type: str) -> list[dict]:
        if source_type == "file":
            ext = Path(file_path).suffix.lower()
            if ext in [".pdf", ".docx", ".pptx"]:
                return self._parse_unstructured(file_path)
            elif ext in [".xlsx", ".csv"]:
                return self._parse_tabular(file_path)
            elif ext == ".txt":
                return self._parse_text(file_path)
        elif source_type == "notion":
            return self._parse_notion_blocks(file_path)  # JSON 블록
        elif source_type == "gmail":
            return self._parse_email(file_path)          # MIME 파싱

    def _parse_unstructured(self, path: str) -> list[dict]:
        elements = partition(filename=path)
        return convert_to_dict(elements)

    def _parse_tabular(self, path: str) -> list[dict]:
        df = pd.read_excel(path) if path.endswith(".xlsx") else pd.read_csv(path)
        markdown_table = df.to_markdown(index=False)
        return [{"type": "Table", "text": markdown_table}]
```

### 5-3. Cleaner (정제 + 구조화)

```python
# backend/services/pipeline/cleaner.py
# 참고: .claude/skills/data-preprocessing.md 1~2단계

class TextCleaner:
    def clean(self, elements: list[dict]) -> str:
        texts = []
        for el in elements:
            text = el.get("text", "")
            # 연속 공백 정리
            text = re.sub(r'\s+', ' ', text)
            # 메일 서명 제거
            text = re.split(r'--\s*\n', text)[0]
            # 최소 길이 필터 (10자 미만 제거)
            if len(text.strip()) >= 10:
                texts.append(text.strip())
        return "\n\n".join(texts)

    def extract_metadata(self, raw_text: str, source_info: dict) -> dict:
        return {
            "title":      source_info.get("title", "Untitled"),
            "created_at": source_info.get("created_at", datetime.utcnow().isoformat()),
            "source":     source_info.get("source_type", "file"),
            "author":     source_info.get("author", ""),
            "tags":       source_info.get("tags", []),
            "file_type":  source_info.get("file_type", "")
        }
```

### 5-4. Chunker (시맨틱 청킹)

```python
# backend/services/pipeline/chunker.py
# 참고: .claude/skills/data-preprocessing.md 3단계

class SemanticChunker:
    def __init__(self):
        self.splitter = SemanticSplitterNodeParser(
            buffer_size=1,
            breakpoint_percentile_threshold=95,
            embed_model=OpenAIEmbedding(model="text-embedding-3-small")
        )

    async def split(self, text: str) -> list[dict]:
        doc = Document(text=text)
        nodes = self.splitter.get_nodes_from_documents([doc])
        return [
            {
                "chunk_index": i,
                "content": node.get_content(),
                "token_count": len(node.get_content().split())
            }
            for i, node in enumerate(nodes)
        ]
```

### 5-5. Refiner (HyDE 재작성)

```python
# backend/services/pipeline/refiner.py
# 참고: .claude/skills/data-preprocessing.md 4단계, prompts.md

class HyDERefiner:
    def __init__(self):
        self.client = AsyncAnthropic()  # Claude Sonnet 4.6

    async def rewrite(self, chunks: list[dict]) -> list[dict]:
        tasks = [self._rewrite_single(chunk) for chunk in chunks]
        return await asyncio.gather(*tasks)

    async def _rewrite_single(self, chunk: dict) -> dict:
        response = await self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=500,
            messages=[{
                "role": "user",
                "content": CLEANING_SYSTEM_PROMPT.format(text=chunk["content"])
            }]
        )
        chunk["rewritten"] = response.content[0].text
        return chunk
```

### 5-6. Embedder (임베딩 + ChromaDB 저장)

```python
# backend/services/pipeline/embedder.py

class VectorEmbedder:
    def __init__(self):
        self.chroma = chromadb.PersistentClient(path="./chroma_db")
        self.collection = self.chroma.get_or_create_collection(
            name="rag_documents",
            metadata={"hnsw:space": "cosine"}
        )

    async def embed_and_store(self, doc_id: str, chunks: list[dict], metadata: dict):
        texts = [c.get("rewritten") or c["content"] for c in chunks]
        ids   = [f"{doc_id}_chunk_{c['chunk_index']}" for c in chunks]
        metas = [
            {**metadata, "chunk_index": c["chunk_index"], "document_id": doc_id}
            for c in chunks
        ]

        # 배치 임베딩 (100개 단위)
        for i in range(0, len(texts), 100):
            self.collection.upsert(
                ids=ids[i:i+100],
                documents=texts[i:i+100],
                metadatas=metas[i:i+100]
            )

        # SQLite에 청크 정보 저장
        for chunk, chroma_id in zip(chunks, ids):
            save_chunk_to_db(doc_id, chunk, chroma_id)
```

---

## 6. RAG 엔진 설계

```python
# backend/services/rag_engine.py
# 참고: .claude/skills/roadmap.md Step 5

class RAGEngine:
    def __init__(self):
        self.chroma = chromadb.PersistentClient(path="./chroma_db")
        self.collection = self.chroma.get_collection("rag_documents")
        self.llm = AsyncAnthropic()

    async def query(self, question: str, top_k: int = 5, filters: dict = None) -> QueryResponse:
        # 1. 벡터 검색
        where = self._build_filter(filters)
        results = self.collection.query(
            query_texts=[question],
            n_results=top_k,
            where=where
        )

        # 2. 컨텍스트 구성
        contexts = self._format_contexts(results)

        # 3. LLM 답변 생성
        answer = await self._generate_answer(question, contexts)

        return QueryResponse(answer=answer, sources=contexts)

    async def stream(self, question: str, top_k: int = 5) -> AsyncGenerator[str, None]:
        # SSE 스트리밍 응답
        results = self.collection.query(query_texts=[question], n_results=top_k)
        contexts = self._format_contexts(results)

        async with self.llm.messages.stream(
            model="claude-sonnet-4-6",
            max_tokens=1500,
            messages=[{"role": "user", "content": RAG_PROMPT.format(
                question=question,
                context="\n\n".join([c["content"] for c in contexts])
            )}]
        ) as stream:
            async for text in stream.text_stream:
                yield f"data: {json.dumps({'delta': text})}\n\n"

        yield f"data: {json.dumps({'sources': contexts, 'done': True})}\n\n"

    def _build_filter(self, filters: dict) -> dict:
        if not filters:
            return None
        # ChromaDB where 절 구성
        conditions = []
        if "source_type" in filters:
            conditions.append({"source_type": {"$eq": filters["source_type"]}})
        return {"$and": conditions} if len(conditions) > 1 else conditions[0] if conditions else None
```

---

## 7. 프론트엔드 컴포넌트 설계

### 7-1. Tailwind 설정 (stitch 기반)

```typescript
// frontend/tailwind.config.ts
// 참고: .claude/skills/design-guide.md 섹션 2

const config: Config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "primary":           "#94a9ad",
        "accent":            "#d7ceb2",
        "background-light":  "#f7f7f7",
        "background-dark":   "#181a1a",
        "neutral-text":      "#333333",
        "neutral-border":    "#E0E0E0",
      },
      fontFamily: { "display": ["Inter", "sans-serif"] },
      borderRadius: {
        "DEFAULT": "0.125rem",
        "lg": "0.25rem",
        "xl": "0.5rem",
        "full": "0.75rem",
      },
    },
  },
}
```

### 7-2. 화면별 레이아웃

#### 홈 페이지 (`/`)
```
stitch/home_page/code.html 기반 → StrucWrite → RAG Knowledge Hub 브랜딩으로 수정

[Navbar]          로고 + 메뉴(허브/탐색/채팅) + 로그인 버튼
[Hero]            제목 + 설명 + "시작하기" CTA + UI 미리보기 이미지
[Features]        3개 피처 카드: 수집(Gather) / 정제(Refine) / 검색(Search)
[Sources Section] 지원 소스 로고 그리드 (Notion, Gmail, PDF, Excel 등)
[CTA]             "무료로 시작하기" 버튼
[Footer]          링크 + 저작권
```

#### 문서 허브 (`/hub`)
```
stitch/dashboard_&_editor/code.html 기반

[사이드바 w-64]
  - 허브 타이틀
  - 소스별 섹션: All / 파일 업로드 / Notion / Gmail
  - 처리 통계: 총 문서 / 총 청크
  - [+ 문서 추가] 버튼

[메인 영역]
  [상단 툴바]
    - 필터 탭: 전체 / 처리중 / 완료 / 오류
    - 정렬: 최신순 / 오래된순
    - 검색 입력창

  [문서 그리드]  (2컬럼 또는 리스트 뷰)
    DocumentCard 컴포넌트 반복:
      - 파일 타입 아이콘 + 제목
      - 소스 배지 (notion/pdf/gmail)
      - 상태 배지 (pending/processing/done/error)
      - 청크 수, 날짜
      - 삭제 / 재처리 버튼

  [우측 패널] (문서 선택 시)
    - 문서 메타데이터
    - 태그 목록
    - 청크 목록 (접기/펼치기)
```

#### 문서 탐색 (`/explore`)
```
stitch/public_board_explore/code.html 기반

[상단]  검색 바 (전문 검색)
[필터]  소스별 탭 + 태그 필터
[그리드] DocumentCard (3컬럼, 이미지/아이콘 포함)
         카드 하단: 조회수, 청크수, 날짜
[로드 더보기] 버튼
```

#### RAG 채팅 (`/chat`)
```
[좌측 사이드바]
  - 채팅 히스토리
  - 필터 설정 (소스 제한)

[메인 채팅 영역]
  [메시지 목록]
    - 사용자 메시지 (우측 정렬)
    - AI 답변 (좌측 정렬, 스트리밍)
    - 출처 카드 (접힌 상태, 클릭 시 확장)

  [하단 입력]   (Floating Pill 형태)
    - 텍스트 입력
    - 소스 필터 아이콘
    - 전송 버튼 (primary 색상)
```

### 7-3. 핵심 컴포넌트 인터페이스

```typescript
// frontend/lib/types.ts

interface Document {
  id: string
  title: string
  sourceType: 'file' | 'notion' | 'gmail' | 'url'
  fileType?: string
  author?: string
  tags: string[]
  status: 'pending' | 'processing' | 'done' | 'error'
  chunkCount: number
  createdAt: string
}

interface Chunk {
  id: string
  chunkIndex: number
  content: string
  rewritten?: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: SourceItem[]
  createdAt: string
}

interface SourceItem {
  documentId: string
  title: string
  chunkIndex: number
  content: string
  score: number
}

// ProcessingBadge 상태
type ProcessingStatus = 'pending' | 'processing' | 'done' | 'error'

// 배지 색상 매핑
const STATUS_STYLES: Record<ProcessingStatus, string> = {
  pending:    "bg-accent/30 text-slate-600",
  processing: "bg-primary/20 text-primary",
  done:       "bg-green-100 text-green-700",
  error:      "bg-red-100 text-red-600",
}
```

---

## 8. 커넥터 설계

### 8-1. Notion 커넥터

```python
# backend/services/connectors/notion_connector.py
# 참고: .claude/skills/roadmap.md Step 1

class NotionConnector:
    def __init__(self, token: str):
        self.client = Client(auth=token)

    def list_databases(self) -> list[dict]:
        """연결 가능한 데이터베이스 목록"""
        result = self.client.search(filter={"property": "object", "value": "database"})
        return [{"id": db["id"], "title": self._get_title(db)} for db in result["results"]]

    def sync_database(self, database_id: str) -> list[dict]:
        """데이터베이스 페이지 전체 수집"""
        pages = []
        cursor = None
        while True:
            resp = self.client.databases.query(
                database_id=database_id,
                start_cursor=cursor
            )
            pages.extend(resp["results"])
            if not resp.get("has_more"):
                break
            cursor = resp["next_cursor"]
        return [self._page_to_document(p) for p in pages]

    def _page_to_document(self, page: dict) -> dict:
        content = self._fetch_blocks_as_text(page["id"])
        return {
            "source_id":   page["id"],
            "title":       self._get_title(page),
            "source_type": "notion",
            "content":     content,
            "created_at":  page["created_time"],
            "author":      page.get("created_by", {}).get("name", ""),
        }
```

### 8-2. Gmail 커넥터

```python
# backend/services/connectors/gmail_connector.py
# 참고: .claude/skills/roadmap.md Step 1

class GmailConnector:
    def __init__(self, credentials_json: str):
        creds = service_account.Credentials.from_service_account_info(
            json.loads(credentials_json),
            scopes=["https://www.googleapis.com/auth/gmail.readonly"]
        )
        self.service = build("gmail", "v1", credentials=creds)

    def sync_emails(self, query: str = "", max_results: int = 50) -> list[dict]:
        messages = self.service.users().messages().list(
            userId="me", q=query, maxResults=max_results
        ).execute().get("messages", [])

        documents = []
        for msg in messages:
            detail = self.service.users().messages().get(
                userId="me", id=msg["id"], format="full"
            ).execute()
            documents.append(self._email_to_document(detail))
        return documents

    def _email_to_document(self, msg: dict) -> dict:
        headers = {h["name"]: h["value"] for h in msg["payload"]["headers"]}
        body = self._extract_body(msg["payload"])
        return {
            "source_id":   msg["id"],
            "title":       headers.get("Subject", "제목 없음"),
            "source_type": "gmail",
            "content":     body,
            "created_at":  datetime.fromtimestamp(int(msg["internalDate"]) / 1000).isoformat(),
            "author":      headers.get("From", ""),
        }
```

---

## 9. 환경변수 정의

```env
# .env

# ─── OpenAI ───────────────────────────
OPENAI_API_KEY=sk-...
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# ─── Anthropic (Claude) ───────────────
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6

# ─── ChromaDB ─────────────────────────
CHROMA_DB_PATH=./chroma_db
CHROMA_COLLECTION=rag_documents

# ─── SQLite ───────────────────────────
DATABASE_URL=sqlite:///./rag_hub.db

# ─── Notion ───────────────────────────
NOTION_API_KEY=secret_...        # 선택 (사용자가 UI에서 입력)

# ─── Google (Gmail) ───────────────────
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# ─── 파이프라인 설정 ────────────────────
MAX_FILE_SIZE_MB=50
MAX_CHUNK_SIZE_TOKENS=512
CHUNK_OVERLAP_TOKENS=50
HyDE_MAX_CHUNKS=200           # HyDE 적용 최대 청크 수 (비용 제어)
BATCH_EMBED_SIZE=100          # 배치 임베딩 크기

# ─── 서버 ────────────────────────────
BACKEND_PORT=8000
FRONTEND_PORT=3000
CORS_ORIGINS=http://localhost:3000
```

---

## 10. 프롬프트 상수

```python
# backend/core/prompts.py
# 참고: .claude/skills/prompts.md

# 문서 정제 프롬프트
CLEANING_SYSTEM_PROMPT = """
다음 텍스트를 RAG 시스템에 적합하게 정제하세요.

규칙:
1. 핵심 정보를 유지하면서 노이즈(광고, 서명, 반복 문구)를 제거
2. 표는 마크다운 형식으로 변환
3. 불완전한 문장은 자연스럽게 완성
4. 원래 의미를 변경하지 말 것
5. 결과만 출력 (설명 없이)

텍스트:
{text}
"""

# HyDE 가상 질문 생성 프롬프트
HYPOTHESIS_PROMPT = """
다음 텍스트에 대해 사용자가 검색할 만한 질문 5개를 생성하세요.
JSON 배열로만 반환하세요: {{"questions": ["질문1", ...]}}

텍스트:
{chunk_text}
"""

# RAG 답변 생성 프롬프트
RAG_ANSWER_PROMPT = """
아래 컨텍스트를 기반으로 질문에 답변하세요.

규칙:
- 컨텍스트에 없는 내용은 추측하지 마세요
- 불확실한 경우 "컨텍스트에서 확인되지 않습니다"라고 답하세요
- 답변 마지막에 참조한 컨텍스트 번호를 [출처 N] 형식으로 표시하세요

컨텍스트:
{context}

질문: {question}
"""
```

---

## 11. 구현 체크리스트

### Phase 1: 백엔드 기반 + 파싱
- [ ] FastAPI 프로젝트 초기화 (`main.py`, CORS, lifespan)
- [ ] SQLite 모델 생성 (Document, Chunk, ConnectorConfig)
- [ ] 파일 업로드 API (`POST /documents/upload`)
- [ ] Unstructured.io 파서 구현 (PDF, DOCX, PPTX)
- [ ] Pandas 파서 구현 (XLSX, CSV)
- [ ] 텍스트 Cleaner 구현

### Phase 2: 파이프라인 완성
- [ ] SemanticChunker 구현 (LlamaIndex)
- [ ] HyDE Refiner 구현 (Claude API)
- [ ] ChromaDB 임베더 구현 (배치 처리)
- [ ] 파이프라인 통합 및 상태 추적
- [ ] 중복 문서 감지 (MD5 해시)

### Phase 3: 프론트엔드 UI
- [ ] Next.js 프로젝트 초기화 + Tailwind 설정
- [ ] Navbar, Sidebar, Footer 컴포넌트 (stitch 기반)
- [ ] 홈 페이지 (`/`) 구현
- [ ] FileUploader 컴포넌트 (드래그앤드롭)
- [ ] DocumentCard, DocumentGrid 컴포넌트
- [ ] ProcessingBadge 컴포넌트
- [ ] 문서 허브 페이지 (`/hub`)

### Phase 4: 커넥터
- [ ] Notion 커넥터 API + UI 설정 패널
- [ ] Gmail OAuth 플로우 + 커넥터 API
- [ ] 문서 탐색 페이지 (`/explore`)

### Phase 5: RAG 검색
- [ ] RAG 엔진 구현 (LlamaIndex + ChromaDB)
- [ ] `POST /rag/query` API
- [ ] `POST /rag/stream` SSE API
- [ ] 채팅 UI (`/chat`) 구현
- [ ] SourceCard 컴포넌트 (출처 표시)

### Phase 6: 최적화
- [ ] 메타데이터 필터링 (소스/태그별)
- [ ] 검색 정확도 테스트 (Recall@5 > 85%)
- [ ] 응답 속도 튜닝 (< 3초)
- [ ] 에러 핸들링 및 재처리 로직

---

## 12. 다음 단계

```
✅ Design 완료 → 다음: /pdca do rag-knowledge-hub
```

**구현 시작 권장 순서:**
1. `backend/` FastAPI 프로젝트 초기화
2. 데이터 모델 및 DB 마이그레이션
3. 파일 업로드 + 파이프라인 (Phase 1-2)
4. `frontend/` Next.js 초기화 + Tailwind 설정
5. 문서 허브 UI (Phase 3)
