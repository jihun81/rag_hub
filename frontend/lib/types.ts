// RAG Knowledge Hub - TypeScript 타입 정의
// 참고: design.md 섹션 7-3

export type SourceType = "file" | "notion" | "gmail" | "outlook" | "url";
export type FileType = "pdf" | "docx" | "doc" | "pptx" | "ppt" | "xlsx" | "xls" | "csv" | "txt" | "md";
export type ProcessingStatus = "pending" | "processing" | "done" | "error";

export interface Document {
  id: string;
  title: string;
  sourceType: SourceType;
  sourceId?: string;
  fileType?: FileType;
  fileSize?: number;
  author?: string;
  tags: string[];
  status: ProcessingStatus;
  errorMsg?: string;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Chunk {
  id: string;
  chunkIndex: number;
  content: string;
  rewritten?: string;
  tokenCount?: number;
}

export interface DocumentDetail extends Document {
  chunks: Chunk[];
}

export interface DocumentListResponse {
  items: Document[];
  total: number;
  page: number;
  size: number;
}

export interface SourceItem {
  documentId: string;
  title: string;
  chunkIndex: number;
  content: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceItem[];
  createdAt: string;
}

export interface QueryRequest {
  question: string;
  topK?: number;
  filters?: Record<string, any>;
}

export interface QueryResponse {
  answer: string;
  sources: SourceItem[];
}

export interface RAGStats {
  totalChunks: number;
  totalDocs: number;
}

export interface ConnectorConfig {
  id: string;
  connector: string;
  isActive: boolean;
  lastSyncAt?: string;
  createdAt: string;
}

export interface NotionDatabase {
  id: string;
  title: string;
  url: string;
}

// 배지 색상 매핑 (stitch 컬러 기준)
export const STATUS_STYLES: Record<ProcessingStatus, string> = {
  pending: "bg-accent/30 text-slate-600 dark:text-slate-400",
  processing: "bg-primary/20 text-primary",
  done: "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  error: "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400",
};

export const STATUS_LABELS: Record<ProcessingStatus, string> = {
  pending: "대기 중",
  processing: "처리 중",
  done: "완료",
  error: "오류",
};

export const SOURCE_LABELS: Record<SourceType, string> = {
  file: "파일",
  notion: "Notion",
  gmail: "Gmail",
  outlook: "Outlook",
  url: "URL",
};

// ─── Board ────────────────────────────────────────────────────────────────────

export interface Post {
  id: string;
  title: string;
  content: string;
  author_id: string;
  tags: string[];
  view_count: number;
  in_rag: boolean;
  doc_id?: string;
  created_at: string;
  updated_at: string;
}

export interface PostListResponse {
  items: Post[];
  total: number;
  page: number;
  size: number;
}

// ─── Connector List Types ─────────────────────────────────────────────────────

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

export interface OutlookMessage {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  in_rag: boolean;
}
