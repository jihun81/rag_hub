# Plan: RAG Knowledge Hub

> **Feature ID**: rag-knowledge-hub
> **작성일**: 2026-02-20
> **레벨**: Dynamic
> **Phase**: Plan
> **참고 Skills**: `.claude/skills/skill.md`, `tech-stack.md`, `data-preprocessing.md`, `roadmap.md`, `prompts.md`, `design-guide.md`

---

## 1. 개요 (Overview)

### 한 줄 정의
여러 플랫폼(이메일, 노션 등)과 파일(PDF, Excel, Doc, 텍스트)을 한 곳에 수집·정제하여, AI가 정확하게 검색·활용할 수 있는 벡터 DB 기반 RAG 허브 웹 애플리케이션.

### 핵심 목적
- **데이터 수집**: 분산된 다양한 소스의 지식을 단일 허브로 통합
- **RAG 최적화 전처리**: AI가 정확히 검색할 수 있도록 노이즈 제거, 구조화, 청킹
- **벡터 DB 저장**: 임베딩 변환 후 ChromaDB/Pinecone에 저장
- **검색 품질 극대화**: HyDE, 메타데이터 필터링, 시맨틱 청킹으로 검색 정확도 향상

---

## 2. 문제 정의 (Problem Statement)

| 현재 상태 | 목표 상태 |
|----------|----------|
| 지식이 이메일, 노션, 로컬 파일에 분산 | 단일 웹 UI에서 모든 소스 통합 관리 |
| 원본 파일 형태로 저장 → AI가 직접 읽기 어려움 | RAG 최적화 전처리 → 벡터 DB에 저장 |
| 검색 시 수동으로 파일 탐색 | 자연어 질문 → AI가 관련 문서 찾아 답변 |
| 문서별 포맷이 달라 일관성 없음 | 정제·구조화로 일관된 형태로 저장 |

---

## 3. 사용자 시나리오 (User Stories)

### 시나리오 1: 파일 업로드 & 자동 정제
```
사용자가 PDF 보고서를 드래그앤드롭으로 업로드한다.
→ 시스템이 자동으로 파싱 → 노이즈 제거 → 청킹 → 임베딩 → 벡터 DB 저장
→ "처리 완료: 47개 청크 저장됨" 알림
```

### 시나리오 2: 플랫폼 연결 & 자동 동기화
```
사용자가 노션 API 키를 설정 패널에 입력한다.
→ 연결된 노션 워크스페이스의 페이지 목록이 표시된다.
→ 동기화할 데이터베이스를 선택하면 자동으로 수집·전처리·저장
→ 이후 변경 사항은 스케줄러로 자동 동기화
```

### 시나리오 3: 문서 탐색 & 관리
```
사용자가 "Public Board" 화면에서 수집된 문서를 탐색한다.
→ 소스별(노션/이메일/PDF), 태그별, 날짜별 필터로 검색
→ 문서 카드 클릭 시 원본 내용과 처리 상태 확인
→ 불필요한 문서 삭제, 재처리 요청 가능
```

### 시나리오 4: RAG 검색 테스트
```
사용자가 에디터 화면에서 "지난 Q4 매출 보고서의 핵심 지표는?" 질문 입력
→ 벡터 DB에서 관련 청크 검색 → LLM으로 답변 생성
→ 답변과 함께 참조 문서 출처 카드 표시
```

---

## 4. 기능 범위 (Feature Scope)

### 4-1. 데이터 수집 (Connectors)

| 소스 | 방식 | 우선순위 |
|------|------|---------|
| **파일 직접 업로드** | PDF, Doc, Excel, PPT, TXT 드래그앤드롭 | P0 (필수) |
| **Notion** | API 연동, 페이지/데이터베이스 선택 동기화 | P0 (필수) |
| **Gmail** | OAuth2, 특정 라벨/기간 이메일 수집 | P1 (중요) |
| **Google Drive** | 파일 선택 동기화 | P2 (선택) |
| **기타 URL** | 웹페이지 크롤링 (단일 URL 입력) | P2 (선택) |

### 4-2. 데이터 전처리 파이프라인

```
수집 데이터
    ↓
[Parsing]       PDF/Doc/Excel/PPT → 텍스트+구조 추출 (Unstructured.io)
    ↓
[Cleaning]      노이즈 제거, 메일 헤더 제거, 중복 제거
    ↓
[Structuring]   표→마크다운 변환, 메타데이터(소스/날짜/작성자/태그) 추출
    ↓
[Chunking]      시맨틱 청킹 (LlamaIndex SemanticSplitter, 512토큰/50오버랩)
    ↓
[Rewriting]     난해한 원문 → LLM으로 검색용 요약문 생성 (HyDE 전략)
    ↓
[Embedding]     text-embedding-3-small → 벡터 변환
    ↓
[Storage]       ChromaDB 저장 (메타데이터 포함)
```

> **참고**: `.claude/skills/data-preprocessing.md` 의 4단계 파이프라인 기준

### 4-3. 문서 관리 UI

- 수집된 문서 목록 (카드 그리드, 필터/정렬)
- 처리 상태 표시 (대기 중 / 처리 중 / 완료 / 오류)
- 소스 연결 설정 패널 (API 키 관리)
- 문서 상세 보기 (원본 + 청크 목록)
- 문서 삭제 / 재처리

### 4-4. RAG 검색 & 답변 (기본)

- 자연어 질문 입력창
- 벡터 검색 (상위 5개 청크 조회)
- LLM 답변 생성 + 출처 문서 카드 표시
- 스트리밍 응답 (SSE)

---

## 5. 제외 범위 (Out of Scope - MVP)

- 팀 협업 / 멀티 유저 권한 관리
- 실시간 자동 동기화 스케줄러 (수동 동기화만 MVP)
- Slack, Teams 등 메시징 플랫폼 연동
- 커스텀 임베딩 모델 선택 UI
- 문서 편집 기능

---

## 6. 기술 스택 결정

> **참고**: `.claude/skills/tech-stack.md`

| 레이어 | 기술 | 선택 이유 |
|--------|------|---------|
| **프론트엔드** | Next.js 14 (App Router) | StrucWrite 디자인 시스템과 일치 |
| **스타일링** | Tailwind CSS + stitch 디자인 | `.claude/skills/design-guide.md` 기준 |
| **백엔드 API** | FastAPI (Python 3.10+) | 비동기 파일 처리, AI 라이브러리 최적 |
| **RAG 오케스트레이션** | LlamaIndex | 데이터 커넥터·인덱싱에 특화 |
| **벡터 DB** | ChromaDB (로컬) → Qdrant (프로덕션) | 개발 단계는 ChromaDB, 이후 마이그레이션 |
| **파일 파싱** | Unstructured.io + Pandas | PDF/Doc/PPT/Excel 통합 처리 |
| **임베딩** | OpenAI text-embedding-3-small | 비용·성능 균형 최적 |
| **LLM** | Claude Sonnet 4.6 / GPT-4o-mini | 답변 생성 + 전처리 Refiner |
| **인증** | NextAuth.js (간단한 이메일 로그인) | MVP는 단일 사용자 기준 |

---

## 7. UI/UX 방향

> **참고**: `.claude/skills/design-guide.md`, `stitch/` 폴더 소스

### 화면 구성 (3개 주요 화면)

```
1. 홈/랜딩 페이지        stitch/home_page/         → 소개 + 시작하기
2. 문서 허브 (대시보드)  stitch/dashboard_&_editor/ → 사이드바 + 문서 목록/에디터 영역
3. 퍼블릭 보드          stitch/public_board_explore/ → 수집 문서 탐색 그리드
```

### 디자인 원칙
- **stitch 소스 기준**: `primary #94a9ad`, `accent #d7ceb2`, Inter 폰트, Tailwind CSS
- 미니멀 + 집중 지향 UI (불필요한 요소 제거)
- 다크 모드 지원 (모든 컴포넌트)
- 처리 상태는 배지로 시각화 (태그 컴포넌트 활용)

---

## 8. 성공 지표 (KPIs)

> **참고**: `.claude/skills/skill.md` KPI 섹션

| 지표 | 목표 | 측정 방법 |
|------|------|---------|
| 검색 정확도 (Recall@5) | > 85% | 테스트 질문셋 20개 평가 |
| 답변 응답 시간 | < 3초 | API 응답 시간 측정 |
| 문서 처리 속도 | > 100 페이지/분 | 배치 처리 벤치마크 |
| 파일 파싱 성공률 | > 95% | 100개 샘플 파일 테스트 |
| 임베딩 비용 | < $10/월 | OpenAI 사용량 모니터링 |

---

## 9. 구현 순서 (개발 우선순위)

> **참고**: `.claude/skills/roadmap.md` Step 1~5 기준

```
Phase 1 (기반)        백엔드 API 구조 + 파일 업로드 + Parsing 엔진
Phase 2 (파이프라인)  Cleaning + Chunking + Embedding + ChromaDB 저장
Phase 3 (UI)          Next.js 설정 + 문서 허브 UI + 업로드 인터페이스
Phase 4 (연동)        Notion 커넥터 + Gmail 커넥터
Phase 5 (RAG)         검색 API + LLM 답변 생성 + 출처 표시 UI
Phase 6 (최적화)      HyDE 재작성 + 메타데이터 필터링 + 성능 튜닝
```

---

## 10. 리스크 & 고려사항

| 리스크 | 영향도 | 대응 방안 |
|--------|--------|---------|
| API 비용 초과 (OpenAI) | 중 | 배치 처리 + 비용 모니터링 대시보드 |
| 대용량 PDF 처리 지연 | 중 | 비동기 큐 처리 (Celery 또는 BackgroundTask) |
| Notion/Gmail OAuth 설정 복잡성 | 중 | 개발 환경은 토큰 직접 입력, 프로덕션은 OAuth |
| 청킹 품질 저하 | 높 | 시맨틱 청킹 + 오버랩 설정 튜닝 필요 |
| 중복 문서 임베딩 | 낮 | 파일 해시(MD5)로 중복 감지 후 스킵 |

---

## 11. 다음 단계

```
✅ Plan 완료 → 다음: /pdca design rag-knowledge-hub
```

**Design 단계에서 정의할 내용:**
- API 엔드포인트 상세 명세
- 데이터 모델 (문서, 청크, 메타데이터 스키마)
- 컴포넌트 구조 (Next.js)
- 디렉토리 구조
- 환경변수 목록
