# Plan: Hub Enhancements

> **Feature ID**: hub-enhancements
> **작성일**: 2026-02-22
> **Phase**: Plan
> **우선순위**: High
> **기반 프로젝트**: rag-knowledge-hub (Match Rate 90% 완료)

---

## 1. 배경 및 목적

기존 RAG Knowledge Hub에 세 가지 핵심 기능을 추가한다:

1. **인증 가드**: 로그인 없이는 주요 메뉴(허브/탐색/채팅/게시판)에 접근 불가
2. **Notion/Gmail 리스트 기반 통합 UX**: 파일 첨부 방식 대신 API 연동으로 목록을 가져와 선택·처리하는 방식
3. **게시판**: 사용자가 직접 텍스트 정보를 등록·조회·관리하는 게시판 메뉴

---

## 2. 기능 요구사항

### FR-01: 인증 가드 (Auth Guard)

- **목표**: 로그인하지 않은 사용자가 보호된 페이지에 접근하면 `/login`으로 자동 리다이렉트
- **보호 대상**: `/hub`, `/explore`, `/chat`, `/board` (게시판)
- **공개 페이지**: `/`, `/login`
- **구현**: Next.js 미들웨어(`middleware.ts`) 또는 `ProtectedRoute` HOC
- **UX**: 로그인 후 원래 요청 URL로 복귀 (redirect query param 활용)

### FR-02: Notion 리스트 기반 통합 UX

- **목표**: 문서 허브에서 Notion 메뉴 선택 시 파일 업로드 UI 대신 Notion 연동 패널 표시
- **플로우**:
  1. "Notion" 사이드바 메뉴 클릭
  2. API 토큰 입력 후 "연결" 버튼 클릭
  3. 연결 성공 시 데이터베이스 목록 표시
  4. 데이터베이스 선택 후 "목록 가져오기" 버튼 클릭
  5. 페이지 목록 표시 (제목, 마지막 수정일, 상태)
  6. 항목 클릭 → 상세 정보(미리보기) 우측 패널에 표시
  7. "RAG에 추가" 처리 버튼 → 파이프라인 실행

### FR-03: Gmail 리스트 기반 통합 UX

- **목표**: 문서 허브에서 Gmail 메뉴 선택 시 이메일 목록 조회 패널 표시
- **플로우**:
  1. "Gmail" 사이드바 메뉴 클릭
  2. Gmail OAuth 연결 버튼 (또는 credentials.json 기반)
  3. 검색 쿼리 입력 (예: `label:inbox`) 후 "메일 목록 가져오기" 버튼
  4. 이메일 목록 표시 (제목, 발신자, 날짜, 미리보기)
  5. 이메일 클릭 → 본문 미리보기 우측 패널
  6. "RAG에 추가" 처리 버튼 → 파이프라인 실행

### FR-04: 게시판 (Bulletin Board)

- **목표**: 사용자가 직접 텍스트 형태의 정보를 등록·조회·수정·삭제하는 게시판
- **기능**:
  - 글 목록 조회 (페이지네이션, 검색)
  - 글 작성 (제목, 본문, 태그)
  - 글 상세 보기 (클릭)
  - 글 수정/삭제 (본인 글만)
  - "RAG에 추가" 버튼 → 게시글 내용을 파이프라인으로 처리하여 지식으로 등록
- **접근**: Navbar 상단 "게시판" 메뉴 추가

---

## 3. 비기능 요구사항

- **인증**: 기존 JWT Bearer 토큰 방식 유지
- **성능**: 목록 조회 API 응답 < 2초
- **UX**: 로딩 상태, 오류 상태, 빈 상태 모두 처리
- **반응형**: 기존 Tailwind 디자인 시스템 유지

---

## 4. 영향 범위

### 프론트엔드 변경

| 파일 | 변경 유형 | 설명 |
|------|---------|------|
| `frontend/middleware.ts` | 신규 | 인증 가드 미들웨어 |
| `frontend/app/hub/page.tsx` | 수정 | Notion/Gmail 패널로 교체 |
| `frontend/components/connector/NotionPanel.tsx` | 신규 | Notion 리스트 패널 |
| `frontend/components/connector/GmailPanel.tsx` | 신규 | Gmail 리스트 패널 |
| `frontend/app/board/page.tsx` | 신규 | 게시판 페이지 |
| `frontend/app/board/[id]/page.tsx` | 신규 | 게시글 상세 페이지 |
| `frontend/components/board/PostCard.tsx` | 신규 | 게시글 카드 컴포넌트 |
| `frontend/components/board/PostEditor.tsx` | 신규 | 글쓰기 에디터 |
| `frontend/components/layout/Navbar.tsx` | 수정 | 게시판 메뉴 추가 |
| `frontend/lib/api.ts` | 수정 | board API, Notion list API 추가 |
| `frontend/lib/types.ts` | 수정 | Post, NotionPage, GmailMessage 타입 추가 |

### 백엔드 변경

| 파일 | 변경 유형 | 설명 |
|------|---------|------|
| `backend/routers/board.py` | 신규 | 게시판 CRUD API |
| `backend/models/document.py` | 수정 | Post 모델 추가 |
| `backend/models/schemas.py` | 수정 | Post 스키마 추가 |
| `backend/routers/connectors.py` | 수정 | Notion 페이지 목록 API 추가 |
| `backend/main.py` | 수정 | board 라우터 등록 |

---

## 5. API 추가 명세

### 게시판 API

| Method | 경로 | 설명 |
|--------|------|------|
| `GET` | `/board` | 게시글 목록 (페이지네이션, 검색) |
| `POST` | `/board` | 게시글 작성 |
| `GET` | `/board/{id}` | 게시글 상세 |
| `PUT` | `/board/{id}` | 게시글 수정 (본인만) |
| `DELETE` | `/board/{id}` | 게시글 삭제 (본인만) |
| `POST` | `/board/{id}/process` | 게시글 → RAG 파이프라인 처리 |

### Notion 목록 API

| Method | 경로 | 설명 |
|--------|------|------|
| `GET` | `/connectors/notion/databases` | Notion 데이터베이스 목록 |
| `GET` | `/connectors/notion/pages?database_id=...` | Notion 페이지 목록 |
| `GET` | `/connectors/notion/page/{page_id}` | Notion 페이지 상세 |

### Gmail 목록 API

| Method | 경로 | 설명 |
|--------|------|------|
| `GET` | `/connectors/gmail/messages?q=...` | Gmail 메시지 목록 |
| `GET` | `/connectors/gmail/message/{id}` | Gmail 메시지 상세 |

---

## 6. 구현 우선순위

```
Priority 1: FR-01 인증 가드 (모든 기능의 전제 조건)
Priority 2: FR-02 Notion 리스트 UX
Priority 3: FR-03 Gmail 리스트 UX
Priority 4: FR-04 게시판
```

---

## 7. 제외 사항 (YAGNI)

- OAuth 소셜 로그인 (현재 username/password 방식 유지)
- 게시판 댓글 기능 (1차 릴리즈 제외)
- 게시판 파일 첨부 (1차 릴리즈 제외)
- Notion/Gmail 실시간 자동 동기화 (수동 동기화만)
- Gmail OAuth flow UI (credentials.json 방식 유지)

---

## 8. 다음 단계

```
✅ Plan 완료 → 다음: /pdca design hub-enhancements
```
