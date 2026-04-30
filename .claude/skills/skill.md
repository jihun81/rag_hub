# RAG 시스템 구축 가이드 (Skill Index)

AI 기반 RAG(Retrieval-Augmented Generation) 시스템 구축을 위한 문서 모음입니다.

---

## 문서 목록

| 파일 | 내용 | 핵심 키워드 |
|------|------|------------|
| [tech-stack.md](./tech-stack.md) | 추천 기술 스택 | Python, FastAPI, LlamaIndex, ChromaDB |
| [data-preprocessing.md](./data-preprocessing.md) | 데이터 전처리 전략 | Cleaning, Chunking, Structuring |
| [prompts.md](./prompts.md) | 핵심 프롬프트 모음 | 정제, 가상질문, 답변생성, 메타데이터 |
| [roadmap.md](./roadmap.md) | 단계별 구축 로드맵 | Step 1~5, 코드 예시, 체크리스트 |

---

## 빠른 시작 가이드

### 1. 환경 설정

```bash
# Python 가상환경 생성
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 핵심 패키지 설치
pip install fastapi uvicorn
pip install llama-index
pip install chromadb
pip install unstructured[all-docs]
pip install pandas openpyxl
pip install openai
pip install notion-client
pip install google-api-python-client
```

### 2. 환경변수 설정 (.env)

```env
OPENAI_API_KEY=sk-...
NOTION_API_KEY=secret_...
GOOGLE_APPLICATION_CREDENTIALS=./credentials.json
CHROMA_DB_PATH=./chroma_db
```

### 3. 파이프라인 실행 순서

```
1. Connector로 데이터 수집
2. Parser로 파일 변환
3. Refiner로 데이터 정제
4. VectorDB에 임베딩 저장
5. FastAPI 서버 실행
6. Next.js UI 접속
```

---

## 아키텍처 다이어그램

```
┌─────────────────────────────────────────────────────┐
│                   데이터 소스                         │
│  [Notion] [Gmail] [PDF] [Excel] [Word] [PPT]        │
└──────────────────────┬──────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────────┐
│               데이터 처리 파이프라인                   │
│  Connector → Parser → Cleaner → Chunker → Refiner   │
└──────────────────────┬──────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────────┐
│                   벡터 저장소                         │
│  Embedding Model → ChromaDB / Pinecone / Qdrant     │
└──────────────────────┬──────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────────┐
│                  서빙 레이어                           │
│  FastAPI (RAG Engine) ← LlamaIndex                  │
└──────────────────────┬──────────────────────────────┘
                       ↓
┌─────────────────────────────────────────────────────┐
│                  사용자 인터페이스                     │
│  Next.js (채팅 UI + 문서 업로드 + 출처 표시)          │
└─────────────────────────────────────────────────────┘
```

---

## 핵심 성능 지표 (KPI)

| 지표 | 목표값 | 측정 방법 |
|------|--------|----------|
| 검색 정확도 (Recall@5) | > 85% | 테스트 질문셋 평가 |
| 답변 응답 시간 | < 3초 | API 응답 시간 측정 |
| 문서 처리 속도 | > 100 페이지/분 | 배치 처리 벤치마크 |
| 임베딩 비용 | < $10/월 | OpenAI 사용량 모니터링 |

---

## 참고 자료

- [LlamaIndex 공식 문서](https://docs.llamaindex.ai)
- [LangChain RAG 가이드](https://python.langchain.com/docs/use_cases/question_answering)
- [Unstructured.io 문서](https://unstructured-io.github.io/unstructured)
- [ChromaDB 시작하기](https://docs.trychroma.com)
- [FastAPI 공식 문서](https://fastapi.tiangolo.com)
