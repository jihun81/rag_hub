# 1. 추천 기술 스택 (Tech Stack)

복잡한 파일 처리와 AI 모델 연동이 핵심이므로, 생태계가 가장 잘 구축된 **Python 기반의 스택**을 추천합니다.

---

## 언어

| 항목 | 선택 | 이유 |
|------|------|------|
| 언어 | **Python 3.10+** | LangChain, LlamaIndex 등 AI 라이브러리 지원 최적화 |

---

## 백엔드 프레임워크

| 항목 | 선택 | 특징 |
|------|------|------|
| 프레임워크 | **FastAPI** | 비동기 처리로 파일 업로드 및 API 호출 최속화 |

---

## RAG 오케스트레이션

| 옵션 | 특징 |
|------|------|
| **LlamaIndex** | 데이터 연결 및 인덱싱에 특화 (권장) |
| **LangChain** | 체인 구성 및 에이전트 구축에 강점 |

---

## 벡터 DB

| 옵션 | 특징 | 추천 시나리오 |
|------|------|--------------|
| **Pinecone** | 관리형 서비스, 대규모 서비스 용이 | 프로덕션 환경 |
| **ChromaDB** | 로컬 실행, 제어권 확보 용이 | 개발/테스트 환경 |
| **Qdrant** | 로컬 실행, 고성능 필터링 지원 | 로컬 프로덕션 |

---

## 파일 파싱 도구

| 도구 | 역할 |
|------|------|
| **Unstructured.io** | PDF, Word, PPT 등 다양한 문서에서 텍스트/표 추출 최강자 |
| **Pandas** | 엑셀 및 CSV 전처리용 |

---

## 프론트엔드

| 항목 | 선택 | 특징 |
|------|------|------|
| 프레임워크 | **Next.js** | 노션과 같은 깔끔한 UI/UX 구현에 적합 |

---

## 전체 스택 요약

```
[프론트엔드]         Next.js
[백엔드 API]         FastAPI (Python 3.10+)
[RAG 오케스트레이션] LlamaIndex / LangChain
[벡터 DB]            Pinecone / ChromaDB / Qdrant
[파일 파싱]          Unstructured.io + Pandas
[임베딩 모델]        OpenAI text-embedding-3-small 또는 HuggingFace
[LLM]                GPT-4o / Claude 3.5 Sonnet
```
