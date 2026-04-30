# 4. 구축 로드맵 (Step-by-Step)

RAG 시스템을 단계별로 구축하는 상세 로드맵입니다.

---

## 전체 아키텍처

```
[데이터 소스]          [처리 파이프라인]         [서빙 레이어]
Notion API    →
Gmail API     →   Connector → Parser →       FastAPI
PDF/Excel     →   Cleaner → Chunker →   →   LlamaIndex   →   Next.js UI
기타 문서      →   Embedder → VectorDB        RAG Engine
```

---

## Step 1: Connector 구축

Notion API, Gmail API를 연동하여 데이터를 가져오는 모듈 작성

### Notion Connector

```python
from notion_client import Client

class NotionConnector:
    def __init__(self, token: str):
        self.client = Client(auth=token)

    def fetch_pages(self, database_id: str) -> list[dict]:
        """데이터베이스의 모든 페이지 가져오기"""
        results = self.client.databases.query(database_id=database_id)
        return results["results"]

    def fetch_page_content(self, page_id: str) -> str:
        """페이지 블록 내용을 텍스트로 변환"""
        blocks = self.client.blocks.children.list(block_id=page_id)
        return self._blocks_to_text(blocks["results"])
```

### Gmail Connector

```python
from google.auth import default
from googleapiclient.discovery import build

class GmailConnector:
    def __init__(self):
        creds, _ = default()
        self.service = build('gmail', 'v1', credentials=creds)

    def fetch_emails(self, query: str = "", max_results: int = 100) -> list[dict]:
        """Gmail에서 이메일 목록 가져오기"""
        messages = self.service.users().messages().list(
            userId='me', q=query, maxResults=max_results
        ).execute()
        return messages.get('messages', [])
```

### 체크리스트
- [ ] Notion API 키 발급 및 환경변수 설정
- [ ] Gmail OAuth2 인증 설정
- [ ] 연동 테스트 및 에러 핸들링

---

## Step 2: Parsing 엔진

Unstructured 라이브러리를 사용해 PDF, Excel 등을 텍스트/마크다운으로 변환

```python
from unstructured.partition.auto import partition
from unstructured.staging.base import convert_to_dict
import pandas as pd

class DocumentParser:

    def parse_pdf(self, file_path: str) -> list[dict]:
        """PDF를 구조화된 요소로 파싱"""
        elements = partition(filename=file_path)
        return convert_to_dict(elements)

    def parse_excel(self, file_path: str) -> str:
        """Excel을 마크다운 테이블로 변환"""
        df = pd.read_excel(file_path)
        return df.to_markdown(index=False)

    def parse_word(self, file_path: str) -> list[dict]:
        """Word 문서 파싱"""
        elements = partition(filename=file_path)
        return convert_to_dict(elements)
```

### 체크리스트
- [ ] Unstructured 라이브러리 설치 (`pip install unstructured`)
- [ ] 파일 유형별 파싱 테스트
- [ ] 표 변환 정확도 검증

---

## Step 3: Refining 파이프라인

위에서 만든 프롬프트를 통해 데이터를 정제하고 요약

```python
from openai import AsyncOpenAI

class Refiner:
    def __init__(self):
        self.client = AsyncOpenAI()

    async def refine_document(self, raw_text: str) -> dict:
        """문서 정제 및 구조화"""
        response = await self.client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": CLEANING_SYSTEM_PROMPT},
                {"role": "user", "content": f"다음 텍스트를 정제해줘:\n{raw_text}"}
            ]
        )
        return self._parse_response(response.choices[0].message.content)

    async def generate_hypothetical_questions(self, chunk: str) -> list[str]:
        """검색용 가상 질문 생성"""
        response = await self.client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "user", "content": HYPOTHESIS_PROMPT.format(chunk_text=chunk)}
            ],
            response_format={"type": "json_object"}
        )
        result = json.loads(response.choices[0].message.content)
        return result.get("questions", [])
```

### 체크리스트
- [ ] 정제 프롬프트 성능 테스트
- [ ] 가상 질문 생성 품질 검증
- [ ] 비용 최적화 (배치 처리 적용)

---

## Step 4: Embedding & Upsert

정제된 텍스트를 벡터로 변환하여 DB에 저장

```python
from llama_index.core import VectorStoreIndex, Document
from llama_index.vector_stores.chroma import ChromaVectorStore
import chromadb

class VectorDBManager:
    def __init__(self):
        self.chroma_client = chromadb.PersistentClient(path="./chroma_db")
        self.collection = self.chroma_client.get_or_create_collection("documents")

    def upsert_documents(self, documents: list[dict]):
        """문서를 벡터 DB에 저장"""
        for doc in documents:
            self.collection.upsert(
                ids=[doc["id"]],
                documents=[doc["content"]],
                metadatas=[doc["metadata"]]
            )

    def search(self, query: str, n_results: int = 5) -> list[dict]:
        """유사 문서 검색"""
        results = self.collection.query(
            query_texts=[query],
            n_results=n_results
        )
        return results
```

### 체크리스트
- [ ] 임베딩 모델 선택 (OpenAI / HuggingFace)
- [ ] 벡터 DB 스키마 설계
- [ ] 중복 문서 처리 전략 수립
- [ ] 배치 임베딩으로 비용 절감

---

## Step 5: Retrieval UI

사용자가 질문하면 벡터 DB에서 관련 문서를 찾아 답변하는 웹 인터페이스 구현

### FastAPI 엔드포인트

```python
from fastapi import FastAPI, UploadFile
from pydantic import BaseModel

app = FastAPI()

class QueryRequest(BaseModel):
    question: str
    filters: dict = {}

@app.post("/query")
async def query(request: QueryRequest):
    """질문에 대한 RAG 기반 답변"""
    # 1. 벡터 검색
    contexts = vector_db.search(request.question, n_results=5)

    # 2. LLM으로 답변 생성
    answer = await llm.generate_answer(
        question=request.question,
        contexts=contexts
    )
    return {"answer": answer, "sources": contexts}

@app.post("/upload")
async def upload_document(file: UploadFile):
    """문서 업로드 및 인덱싱"""
    content = await file.read()
    # 파이프라인 실행: Parse → Refine → Embed → Store
    await pipeline.process(content, file.filename)
    return {"status": "success", "filename": file.filename}
```

### Next.js 채팅 UI 구성

```
pages/
  index.tsx          # 메인 채팅 인터페이스
  upload.tsx         # 문서 업로드 페이지
components/
  ChatWindow.tsx     # 대화 창
  MessageBubble.tsx  # 메시지 버블 (출처 표시 포함)
  SourceCard.tsx     # 참조 문서 카드
  FileUploader.tsx   # 드래그앤드롭 업로드
```

### 체크리스트
- [ ] FastAPI 서버 구축 및 CORS 설정
- [ ] 스트리밍 응답 구현 (SSE)
- [ ] Next.js 채팅 UI 구현
- [ ] 출처 문서 하이라이팅 기능
- [ ] 문서 업로드 드래그앤드롭 UI

---

## 전체 진행 타임라인

| 단계 | 작업 내용 | 예상 기간 |
|------|----------|----------|
| Step 1 | Connector 구축 (Notion, Gmail) | 1주 |
| Step 2 | Parsing 엔진 구축 | 1주 |
| Step 3 | Refining 파이프라인 | 1주 |
| Step 4 | Embedding & VectorDB | 1주 |
| Step 5 | Retrieval UI 구현 | 2주 |
| 통합 테스트 | E2E 검증 및 성능 튜닝 | 1주 |

**총 예상 기간: 약 7주**
