// FastAPI 클라이언트
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const headers = new Headers(options?.headers);

  // JSON이 기본이지만 FormData인 경우는 Content-Type을 fetch가 자동 설정하게 둠
  if (!headers.has("Content-Type") && !(options?.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const fullPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE}${fullPath}`;

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API 오류가 발생했습니다.");
  }

  // 204 No Content 또는 빈 응답 처리
  if (res.status === 204) {
    return {} as T;
  }

  return res.json();
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authApi = {
  login: async (username: string, password: string) => {
    const form = new URLSearchParams();
    form.append("username", username);
    form.append("password", password);
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
    });
    if (!res.ok) throw new Error("로그인 실패. 아이디/비밀번호를 확인하세요.");
    return res.json();
  },
};

// ─── Users ───────────────────────────────────────────────────────────────────
export const usersApi = {
  list: () => request<any[]>("/users/"),
  create: (data: any) => request<any>("/users/", { method: "POST", body: JSON.stringify(data) }),
};

// ─── Admin ───────────────────────────────────────────────────────────────────
export const adminApi = {
  listCompanies: () => request<any[]>("/admin/companies"),
  createCompany: (data: { code: string; name: string }) =>
    request<any>("/admin/companies", { method: "POST", body: JSON.stringify(data) }),
  deleteCompany: (code: string) =>
    request<any>(`/admin/companies/${code}`, { method: "DELETE" }),
};

// ─── Connections ──────────────────────────────────────────────────────────────
export const connectionsApi = {
  list: () => request<any[]>("/connections/"),
  create: (data: { name: string; description?: string }) =>
    request<any>("/connections/", { method: "POST", body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<any>(`/connections/${id}`, { method: "DELETE" }),
};

// ─── Documents ───────────────────────────────────────────────────────────────
export const documentsApi = {
  upload: async (file: File, connectionId?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (connectionId) form.append("connection_id", connectionId);

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const headers: HeadersInit = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}/documents/upload`, {
      method: "POST",
      headers,
      body: form
    });
    if (!res.ok) throw new Error((await res.json()).detail);
    return res.json();
  },
  list: (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return request(`/documents${qs}`);
  },
  get: (id: string) => request(`/documents/${id}`),
  delete: (id: string) => request(`/documents/${id}`, { method: "DELETE" }),
  reprocess: (id: string) => request(`/documents/${id}/reprocess`, { method: "POST" }),
};

// ─── Pipeline ────────────────────────────────────────────────────────────────
export const pipelineApi = {
  status: (docId: string) => request(`/pipeline/status/${docId}`),
  jobs: () => request("/pipeline/jobs"),
};

// ─── Connectors ──────────────────────────────────────────────────────────────
export const connectorsApi = {
  list: () => request("/connectors"),
  connectNotion: (token: string) =>
    request("/connectors/notion/connect", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),
  syncNotion: (databaseId: string) =>
    request("/connectors/notion/sync", {
      method: "POST",
      body: JSON.stringify({ database_id: databaseId }),
    }),
  syncGmail: (query = "label:inbox", maxResults = 50) =>
    request("/connectors/gmail/sync", {
      method: "POST",
      body: JSON.stringify({ query, max_results: maxResults }),
    }),
  disconnect: (connector: string) =>
    request(`/connectors/${connector}`, { method: "DELETE" }),
  // ─── Notion 목록/상세/처리 ───────────────────────────────────────────────
  getNotionDatabases: () => request("/connectors/notion/databases"),
  getNotionPages: (databaseId: string) =>
    request(`/connectors/notion/pages?database_id=${databaseId}`),
  getNotionPageDetail: (pageId: string) =>
    request(`/connectors/notion/page/${pageId}`),
  processNotionPage: (pageId: string) =>
    request(`/connectors/notion/page/${pageId}/process`, { method: "POST" }),
  // ─── Gmail 목록/상세/처리 ────────────────────────────────────────────────
  getGmailMessages: (q = "label:inbox", maxResults = 20) =>
    request(`/connectors/gmail/messages?q=${encodeURIComponent(q)}&max_results=${maxResults}`),
  getGmailMessageDetail: (msgId: string) =>
    request(`/connectors/gmail/message/${msgId}`),
  processGmailMessage: (msgId: string) =>
    request(`/connectors/gmail/message/${msgId}/process`, { method: "POST" }),
  connectGmail: (data: { client_id: string; client_secret: string; redirect_uri: string }) =>
    request("/connectors/gmail/connect", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  gmailCallback: (code: string) =>
    request("/connectors/gmail/callback", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
};

// ─── Board ────────────────────────────────────────────────────────────────────
export const boardApi = {
  list: (params?: { page?: number; size?: number; search?: string }) => {
    const filtered = Object.fromEntries(
      Object.entries(params || {})
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    );
    const qs = Object.keys(filtered).length
      ? "?" + new URLSearchParams(filtered).toString()
      : "";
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

// ─── Outlook ─────────────────────────────────────────────────────────────────
export const outlookApi = {
  connect: (data: { client_id: string; client_secret: string; redirect_uri: string }) =>
    request("/connectors/outlook/connect", { method: "POST", body: JSON.stringify(data) }),
  callback: (code: string) =>
    request("/connectors/outlook/callback", { method: "POST", body: JSON.stringify({ code }) }),
  getMessages: (search = "", maxResults = 20) =>
    request(`/connectors/outlook/messages?search=${encodeURIComponent(search)}&max_results=${maxResults}`),
  getMessageDetail: (msgId: string) =>
    request(`/connectors/outlook/message/${msgId}`),
  processMessage: (msgId: string) =>
    request(`/connectors/outlook/message/${msgId}/process`, { method: "POST" }),
};

// ─── RAG ─────────────────────────────────────────────────────────────────────
export const ragApi = {
  query: (question: string, topK = 5, filters?: Record<string, string>, searchMode = "vector") =>
    request("/rag/query", {
      method: "POST",
      body: JSON.stringify({ question, top_k: topK, filters, search_mode: searchMode }),
    }),
  stats: () => request("/rag/stats"),

  // SSE 스트리밍
  streamUrl: (question: string, topK = 5) =>
    `${API_BASE}/rag/stream`,

  stream: async function* (
    question: string,
    topK = 5,
    filters?: Record<string, string>,
    searchMode = "vector"
  ): AsyncGenerator<{ delta?: string; sources?: unknown[]; done?: boolean }> {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const headers: HeadersInit = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}/rag/stream`, {
      method: "POST",
      headers,
      body: JSON.stringify({ question, top_k: topK, filters, search_mode: searchMode }),
    });
    if (!res.body) return;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          try {
            yield JSON.parse(line.slice(6));
          } catch { }
        }
      }
    }
  },
};
