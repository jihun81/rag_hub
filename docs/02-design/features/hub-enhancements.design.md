# Design: Hub Enhancements

> **Feature ID**: hub-enhancements
> **작성일**: 2026-02-22
> **Phase**: Design
> **참고 Plan**: `docs/01-plan/features/hub-enhancements.plan.md`

---

## 1. 전체 아키텍처 변경점

```
┌─────────────────────────────────────────────────────────────────┐
│                     NEXT.JS FRONTEND                             │
│  ┌──────────┐  ┌──────────────┐  ┌──────────┐  ┌────────────┐  │
│  │  홈 페이지  │  │  문서 허브    │  │ 문서 탐색 │  │  AI 검색   │  │
│  │ /  (공개) │  │ /hub  🔒    │  │ /explore │  │ /chat  🔒 │  │
│  └──────────┘  └──────────────┘  └──────────┘  └────────────┘  │
│  ┌──────────┐  ┌──────────────┐                                  │
│  │  로그인   │  │  게시판  🔒  │                                  │
│  │ /login   │  │ /board       │                                  │
│  └──────────┘  └──────────────┘                                  │
│                                                                   │
│  🔒 = 인증 가드 (미로그인 시 /login 리다이렉트)                  │
└─────────────────────────────────────────────────────────────────┘
                          ↕ HTTP + JWT Bearer
┌─────────────────────────────────────────────────────────────────┐
│                    FASTAPI BACKEND                                │
│  기존: /documents, /pipeline, /connectors, /rag, /auth, /users  │
│  추가: /board                                                     │
│  수정: /connectors (Notion 페이지 목록, Gmail 메시지 목록 추가)  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. FR-01: 인증 가드 구현

### 2-1. Next.js 미들웨어

```typescript
// frontend/middleware.ts

import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PATHS = ["/hub", "/explore", "/chat", "/board", "/admin"];
const PUBLIC_PATHS = ["/", "/login"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  const token = request.cookies.get("token")?.value;
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
```

### 2-2. AuthContext 수정 - 쿠키 동기화

```typescript
// frontend/contexts/AuthContext.tsx (수정)
// 기존 localStorage에 추가로 쿠키에도 토큰 저장
// (미들웨어가 서버사이드에서 쿠키를 읽기 때문)

const login = (newToken: string, newUsername: string, newRole: string) => {
  localStorage.setItem("token", newToken);
  localStorage.setItem("username", newUsername);
  localStorage.setItem("role", newRole);
  // 미들웨어용 쿠키 (httpOnly 없이, JS 접근 필요)
  document.cookie = `token=${newToken}; path=/; max-age=86400; SameSite=Lax`;
  setToken(newToken);
  setUsername(newUsername);
  setRole(newRole);
};

const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  localStorage.removeItem("role");
  document.cookie = "token=; path=/; max-age=0";
  setToken(null);
  setUsername(null);
  setRole(null);
};
```

### 2-3. 로그인 후 리다이렉트 처리

```typescript
// frontend/app/login/page.tsx (수정)
// redirect query param이 있으면 로그인 성공 후 해당 URL로 이동

const router = useRouter();
const searchParams = useSearchParams();
const redirectTo = searchParams.get("redirect") || "/hub";

// handleLogin 성공 후:
router.push(redirectTo);
```

---

## 3. FR-02: Notion 리스트 기반 허브 UX

### 3-1. 화면 레이아웃 (hub/page.tsx 수정)

```
[사이드바]
  - 전체 문서 (all)
  - 파일 업로드 (file)  → 기존 FileUploader 표시
  - Notion             → NotionPanel 표시
  - Gmail              → GmailPanel 표시

[메인 영역]
  source === "file"   → 기존 FileUploader + DocumentGrid
  source === "notion" → NotionPanel (연결 → 목록 → 선택 → 처리)
  source === "gmail"  → GmailPanel (연결 → 목록 → 선택 → 처리)
  source === "all"    → DocumentGrid (전체)
```

### 3-2. NotionPanel 컴포넌트

```typescript
// frontend/components/connector/NotionPanel.tsx

interface NotionPage {
  id: string;
  title: string;
  url: string;
  lastEditedTime: string;
  inRAG: boolean;  // 이미 RAG에 추가된 여부
}

interface NotionDatabase {
  id: string;
  title: string;
}

// State machine:
// idle → connecting → connected(databases) → loadingPages → pages(list) → selected(detail)

type NotionStep =
  | { state: "idle" }
  | { state: "connected"; databases: NotionDatabase[] }
  | { state: "pages"; pages: NotionPage[]; databaseId: string }
  | { state: "selected"; page: NotionPage; preview: string };

// UI 구조:
// [Step 1] API 토큰 입력 + "연결" 버튼
// [Step 2] 데이터베이스 선택 드롭다운 + "목록 가져오기" 버튼
// [Step 3] 페이지 목록 (테이블/리스트)
//   - 각 행: 제목, 수정일, 상태배지(inRAG여부)
//   - 클릭 시 우측 패널에 미리보기
//   - "RAG에 추가" 버튼
```

```typescript
// 컴포넌트 전체 구조
export default function NotionPanel({ onProcessed }: { onProcessed: () => void }) {
  const [step, setStep] = useState<NotionStep>({ state: "idle" });
  const [token, setToken] = useState("");
  const [selectedDb, setSelectedDb] = useState("");
  const [selectedPage, setSelectedPage] = useState<NotionPage | null>(null);
  const [processing, setProcessing] = useState<string | null>(null); // 처리 중인 page_id

  const handleConnect = async () => {
    const data = await connectorsApi.connectNotion(token);
    setStep({ state: "connected", databases: data.databases });
  };

  const handleLoadPages = async () => {
    const data = await connectorsApi.getNotionPages(selectedDb);
    setStep({ state: "pages", pages: data.pages, databaseId: selectedDb });
  };

  const handleProcess = async (pageId: string) => {
    setProcessing(pageId);
    await connectorsApi.processNotionPage(pageId);
    onProcessed();
    setProcessing(null);
  };

  // ... 렌더링
}
```

### 3-3. GmailPanel 컴포넌트

```typescript
// frontend/components/connector/GmailPanel.tsx

interface GmailMessage {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;  // 미리보기 텍스트
  inRAG: boolean;
}

// State machine:
// idle → connected → loadingMessages → messages(list) → selected(detail)

export default function GmailPanel({ onProcessed }: { onProcessed: () => void }) {
  const [isConnected, setIsConnected] = useState(false);
  const [query, setQuery] = useState("label:inbox");
  const [messages, setMessages] = useState<GmailMessage[]>([]);
  const [selectedMsg, setSelectedMsg] = useState<GmailMessage | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);

  const handleLoadMessages = async () => {
    const data = await connectorsApi.getGmailMessages(query);
    setMessages(data.messages);
  };

  const handleProcess = async (msgId: string) => {
    setProcessing(msgId);
    await connectorsApi.processGmailMessage(msgId);
    onProcessed();
    setProcessing(null);
  };
  // ...
}
```

---

## 4. FR-04: 게시판

### 4-1. 백엔드 - Post 모델

```python
# backend/models/document.py (추가)

class Post(Base):
    __tablename__ = "posts"

    id         = Column(String, primary_key=True, default=lambda: str(uuid4()))
    title      = Column(String, nullable=False)
    content    = Column(Text, nullable=False)
    author_id  = Column(String, nullable=False)   # 작성자 username
    tags       = Column(JSON, default=[])
    view_count = Column(Integer, default=0)
    in_rag     = Column(Boolean, default=False)   # RAG에 추가 여부
    doc_id     = Column(String, nullable=True)    # 연결된 Document ID
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
```

### 4-2. 백엔드 - Post 스키마

```python
# backend/models/schemas.py (추가)

class PostCreate(BaseModel):
    title: str
    content: str
    tags: List[str] = []

class PostUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    tags: Optional[List[str]] = None

class PostResponse(BaseModel):
    id: str
    title: str
    content: str
    author_id: str
    tags: List[str]
    view_count: int
    in_rag: bool
    doc_id: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class PostListResponse(BaseModel):
    items: List[PostResponse]
    total: int
    page: int
    size: int
```

### 4-3. 백엔드 - Board 라우터

```python
# backend/routers/board.py

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.models.document import Post, Document
from backend.models.schemas import PostCreate, PostUpdate, PostResponse, PostListResponse
from backend.core.security import get_current_user
from backend.services.pipeline import run_pipeline
from backend.core.config import settings
from pathlib import Path
import tempfile

router = APIRouter(prefix="/board", tags=["board"])


@router.get("", response_model=PostListResponse)
def list_posts(
    page: int = 1,
    size: int = 20,
    search: str = "",
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(Post)
    if search:
        query = query.filter(
            Post.title.contains(search) | Post.content.contains(search)
        )
    total = query.count()
    items = query.order_by(Post.created_at.desc()).offset((page-1)*size).limit(size).all()
    return PostListResponse(items=items, total=total, page=page, size=size)


@router.post("", response_model=PostResponse)
def create_post(
    data: PostCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    post = Post(
        title=data.title,
        content=data.content,
        tags=data.tags,
        author_id=current_user.username
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


@router.get("/{post_id}", response_model=PostResponse)
def get_post(post_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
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
    current_user=Depends(get_current_user)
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
    current_user=Depends(get_current_user)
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
    current_user=Depends(get_current_user)
):
    """게시글을 RAG 파이프라인으로 처리"""
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")
    if post.in_rag:
        raise HTTPException(400, "이미 RAG에 추가된 게시글입니다.")

    # 임시 파일로 저장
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
        status="pending"
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {
        "title": post.title,
        "source_type": "board",
        "file_type": "txt",
        "author": post.author_id,
        "document_id": doc.id
    }
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "board", source_info, db)

    post.in_rag = True
    post.doc_id = doc.id
    db.commit()

    return {"ok": True, "doc_id": doc.id}
```

### 4-4. 백엔드 - Connector 추가 엔드포인트

```python
# backend/routers/connectors.py (추가)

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
    pages = connector.list_pages(database_id)  # 새 메서드 추가
    # 이미 RAG에 있는지 확인
    for p in pages:
        existing = db.query(Document).filter(Document.source_id == p["id"]).first()
        p["in_rag"] = existing is not None
    return {"pages": pages}


@router.get("/notion/page/{page_id}")
def get_notion_page_detail(page_id: str, db: Session = Depends(get_db)):
    """Notion 페이지 상세 (미리보기용)"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")
    connector = NotionConnector(cfg.config_json.get("token", ""))
    content = connector.get_page_content(page_id)  # 새 메서드
    return {"content": content}


@router.post("/notion/page/{page_id}/process")
def process_notion_page(
    page_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """단일 Notion 페이지를 RAG 파이프라인으로 처리"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "notion").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "노션이 연결되지 않았습니다.")

    existing = db.query(Document).filter(Document.source_id == page_id).first()
    if existing:
        raise HTTPException(400, "이미 처리된 페이지입니다.")

    connector = NotionConnector(cfg.config_json.get("token", ""))
    page_data = connector.get_page_as_document(page_id)  # 새 메서드

    tmp = Path(settings.upload_dir) / f"notion_{page_id}.txt"
    tmp.write_text(page_data["content"], encoding="utf-8")

    doc = Document(
        title=page_data["title"],
        source_type="notion",
        source_id=page_id,
        file_path=str(tmp),
        file_type="txt",
        author=page_data.get("author", ""),
        status="pending"
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {"title": doc.title, "source_type": "notion",
                   "file_type": "txt", "author": doc.author, "document_id": doc.id}
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "notion", source_info, db)
    return {"ok": True, "doc_id": doc.id}


@router.get("/gmail/messages")
def get_gmail_messages(q: str = "label:inbox", max_results: int = 20, db: Session = Depends(get_db)):
    """Gmail 메시지 목록 조회"""
    cfg = db.query(ConnectorConfig).filter(ConnectorConfig.connector == "gmail").first()
    if not cfg or not cfg.is_active:
        raise HTTPException(400, "Gmail이 연결되지 않았습니다.")
    credentials_json = json.dumps(cfg.config_json.get("credentials", {}))
    connector = GmailConnector(credentials_json)
    messages = connector.list_messages(query=q, max_results=max_results)  # 새 메서드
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
    detail = connector.get_message_detail(msg_id)  # 새 메서드
    return detail


@router.post("/gmail/message/{msg_id}/process")
def process_gmail_message(
    msg_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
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
    tmp.write_text(email_data["content"], encoding="utf-8")

    doc = Document(
        title=email_data["subject"],
        source_type="gmail",
        source_id=msg_id,
        file_path=str(tmp),
        file_type="txt",
        author=email_data.get("from", ""),
        status="pending"
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    source_info = {"title": doc.title, "source_type": "gmail",
                   "file_type": "txt", "author": doc.author, "document_id": doc.id}
    background_tasks.add_task(run_pipeline, doc.id, str(tmp), "gmail", source_info, db)
    return {"ok": True, "doc_id": doc.id}
```

### 4-5. NotionConnector 추가 메서드

```python
# backend/services/connectors/notion_connector.py (추가 메서드)

def list_pages(self, database_id: str) -> list[dict]:
    """데이터베이스의 페이지 목록 (상세 동기화 없이 메타데이터만)"""
    pages = []
    cursor = None
    while True:
        resp = self.client.databases.query(
            database_id=database_id,
            start_cursor=cursor
        )
        for page in resp["results"]:
            pages.append({
                "id": page["id"],
                "title": self._get_title(page),
                "url": page.get("url", ""),
                "last_edited_time": page.get("last_edited_time", ""),
            })
        if not resp.get("has_more"):
            break
        cursor = resp["next_cursor"]
    return pages

def get_page_content(self, page_id: str) -> str:
    """페이지 블록 내용을 텍스트로 반환 (미리보기용)"""
    return self._fetch_blocks_as_text(page_id)

def get_page_as_document(self, page_id: str) -> dict:
    """페이지를 Document 형태로 변환"""
    page = self.client.pages.retrieve(page_id)
    content = self._fetch_blocks_as_text(page_id)
    return {
        "source_id": page_id,
        "title": self._get_title(page),
        "content": content,
        "created_at": page.get("created_time", ""),
        "author": page.get("created_by", {}).get("name", ""),
    }
```

### 4-6. GmailConnector 추가 메서드

```python
# backend/services/connectors/gmail_connector.py (추가 메서드)

def list_messages(self, query: str = "", max_results: int = 20) -> list[dict]:
    """메시지 목록 (메타데이터만, 빠른 조회)"""
    result = self.service.users().messages().list(
        userId="me", q=query, maxResults=max_results
    ).execute()
    messages = result.get("messages", [])
    items = []
    for msg in messages:
        detail = self.service.users().messages().get(
            userId="me", id=msg["id"], format="metadata",
            metadataHeaders=["Subject", "From", "Date"]
        ).execute()
        headers = {h["name"]: h["value"] for h in detail["payload"]["headers"]}
        items.append({
            "id": msg["id"],
            "subject": headers.get("Subject", "제목 없음"),
            "from": headers.get("From", ""),
            "date": headers.get("Date", ""),
            "snippet": detail.get("snippet", ""),
        })
    return items

def get_message_detail(self, msg_id: str) -> dict:
    """메시지 전체 내용"""
    detail = self.service.users().messages().get(
        userId="me", id=msg_id, format="full"
    ).execute()
    headers = {h["name"]: h["value"] for h in detail["payload"]["headers"]}
    body = self._extract_body(detail["payload"])
    return {
        "id": msg_id,
        "subject": headers.get("Subject", "제목 없음"),
        "from": headers.get("From", ""),
        "date": headers.get("Date", ""),
        "snippet": detail.get("snippet", ""),
        "content": body,
    }
```

---

## 5. 프론트엔드 타입 추가

```typescript
// frontend/lib/types.ts (추가)

export interface Post {
  id: string;
  title: string;
  content: string;
  authorId: string;
  tags: string[];
  viewCount: number;
  inRag: boolean;
  docId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PostListResponse {
  items: Post[];
  total: number;
  page: number;
  size: number;
}

export interface NotionPage {
  id: string;
  title: string;
  url: string;
  lastEditedTime: string;
  inRag: boolean;
}

export interface GmailMessage {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  inRag: boolean;
}
```

---

## 6. 프론트엔드 API 추가

```typescript
// frontend/lib/api.ts (추가)

// ─── Board ───────────────────────────────────────────────────────────────────
export const boardApi = {
  list: (params?: { page?: number; size?: number; search?: string }) => {
    const qs = params ? "?" + new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]))
    ).toString() : "";
    return request(`/board${qs}`);
  },
  get: (id: string) => request(`/board/${id}`),
  create: (data: { title: string; content: string; tags: string[] }) =>
    request("/board", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Partial<{ title: string; content: string; tags: string[] }>) =>
    request(`/board/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  delete: (id: string) => request(`/board/${id}`, { method: "DELETE" }),
  process: (id: string) => request(`/board/${id}/process`, { method: "POST" }),
};

// ─── Connectors (추가) ───────────────────────────────────────────────────────
// connectorsApi에 추가:
// getNotionDatabases, getNotionPages, getNotionPageDetail, processNotionPage
// getGmailMessages, getGmailMessageDetail, processGmailMessage
export const connectorsApi = {
  // ... 기존 유지 ...
  getNotionDatabases: () => request("/connectors/notion/databases"),
  getNotionPages: (databaseId: string) =>
    request(`/connectors/notion/pages?database_id=${databaseId}`),
  getNotionPageDetail: (pageId: string) =>
    request(`/connectors/notion/page/${pageId}`),
  processNotionPage: (pageId: string) =>
    request(`/connectors/notion/page/${pageId}/process`, { method: "POST" }),
  getGmailMessages: (q = "label:inbox", maxResults = 20) =>
    request(`/connectors/gmail/messages?q=${encodeURIComponent(q)}&max_results=${maxResults}`),
  getGmailMessageDetail: (msgId: string) =>
    request(`/connectors/gmail/message/${msgId}`),
  processGmailMessage: (msgId: string) =>
    request(`/connectors/gmail/message/${msgId}/process`, { method: "POST" }),
};
```

---

## 7. 게시판 페이지 UI 설계

### 7-1. 게시판 목록 (`/board`)

```
[Navbar + "게시판" 메뉴 링크 추가]

[상단 툴바]
  - 검색 입력창
  - "글쓰기" 버튼 (로그인한 사용자)

[게시글 목록 테이블/카드]
  - 번호, 제목, 작성자, 날짜, 조회수, RAG 상태
  - 클릭 시 /board/[id] 이동
  - RAG 추가 완료 글: 배지로 표시

[페이지네이션]
```

### 7-2. 게시글 상세 (`/board/[id]`)

```
[뒤로가기 버튼]
[제목, 작성자, 날짜, 조회수]
[태그 배지 목록]
[본문 내용 (pre-wrap 스타일)]

[하단 액션]
  - "수정" 버튼 (본인 글)
  - "삭제" 버튼 (본인 글)
  - "RAG에 추가" 버튼 (미처리 시) → 클릭 시 파이프라인 실행 → 완료 배지로 변경
```

### 7-3. 글쓰기/수정 (모달 또는 별도 페이지)

```
[제목 입력]
[본문 textarea (고정 높이 300px)]
[태그 입력 (콤마 구분)]
[취소 / 저장 버튼]
```

---

## 8. 구현 순서 체크리스트

### Phase 1: 인증 가드
- [ ] `frontend/middleware.ts` 생성 (쿠키 기반 토큰 체크)
- [ ] `AuthContext.tsx` 수정 (login/logout에 쿠키 동기화)
- [ ] `app/login/page.tsx` 수정 (redirect query param 처리)

### Phase 2: 백엔드 확장
- [ ] `backend/models/document.py` - Post 모델 추가
- [ ] `backend/models/schemas.py` - Post 스키마 추가
- [ ] `backend/routers/board.py` 신규 생성
- [ ] `backend/main.py` - board 라우터 등록, source_type 허용값에 "board" 추가
- [ ] `backend/routers/connectors.py` - 목록/상세/처리 엔드포인트 추가
- [ ] `backend/services/connectors/notion_connector.py` - 메서드 추가
- [ ] `backend/services/connectors/gmail_connector.py` - 메서드 추가

### Phase 3: 프론트엔드 타입/API
- [ ] `frontend/lib/types.ts` - Post, NotionPage, GmailMessage 타입 추가
- [ ] `frontend/lib/api.ts` - boardApi, connectorsApi 확장

### Phase 4: 허브 UX 개선
- [ ] `frontend/components/connector/NotionPanel.tsx` 신규
- [ ] `frontend/components/connector/GmailPanel.tsx` 신규
- [ ] `frontend/app/hub/page.tsx` - source 분기 처리 수정

### Phase 5: 게시판
- [ ] `frontend/components/board/PostCard.tsx` 신규
- [ ] `frontend/components/board/PostEditor.tsx` 신규
- [ ] `frontend/app/board/page.tsx` 신규
- [ ] `frontend/app/board/[id]/page.tsx` 신규
- [ ] `frontend/components/layout/Navbar.tsx` - "게시판" 메뉴 추가

---

## 9. 다음 단계

```
✅ Design 완료 → 구현 시작
```

**구현 시작 권장 순서:**
1. Phase 1: 인증 가드 (middleware.ts + AuthContext 수정)
2. Phase 2: 백엔드 확장 (Post 모델 + board 라우터 + connector 확장)
3. Phase 3: 프론트엔드 타입/API 추가
4. Phase 4: 허브 UX 개선 (Notion/Gmail 패널)
5. Phase 5: 게시판 UI
