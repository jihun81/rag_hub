# Gap Detector Agent Memory

## Project: RAG Knowledge Hub (preAi)

### Structure
- **Backend**: `c:\metanet\app\SI\preAi\backend\` (FastAPI + SQLite + ChromaDB)
- **Frontend**: `c:\metanet\app\SI\preAi\frontend\` (Next.js 14 App Router + Tailwind)
- **Design docs**: `c:\metanet\app\SI\preAi\docs\02-design\features\`

### Last Analysis: 2026-02-20
- Feature: `rag-knowledge-hub`
- Match Rate: **90%**
- Report: `c:\metanet\app\SI\preAi\docs\03-analysis\features\rag-knowledge-hub.analysis.md`

### Key Patterns
- Backend: all designed files implemented (100%); many enhancements added
- Frontend: pages 100%, but many designed standalone components are inlined into parent files
- Common pattern: ChatWindow.tsx contains MessageBubble, SourceCard, QueryInput inline
- Gmail OAuth connect endpoint missing; Gmail connector uses OAuth2 instead of service_account

### Known Gaps
- Missing: gmail/connect endpoint, DocumentDetail, ConnectorCard, NotionSetup, GmailSetup, Button.tsx
- Missing: next.config.ts, API proxy route, Dockerfiles, README.md
- Inlined (not separate files): Sidebar, Footer, DocumentGrid, FilterTabs, LoadingSpinner
