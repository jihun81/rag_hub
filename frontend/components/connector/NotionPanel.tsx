"use client";
import { useState } from "react";
import { connectorsApi } from "@/lib/api";
import { NotionPage } from "@/lib/types";

interface NotionDatabase {
  id: string;
  title: string;
  url?: string;
}

type Step =
  | { state: "idle" }
  | { state: "connected"; databases: NotionDatabase[] }
  | { state: "pages"; pages: NotionPage[]; databaseId: string }
  | { state: "selected"; page: NotionPage; preview: string };

interface Props {
  onProcessed: () => void;
}

export default function NotionPanel({ onProcessed }: Props) {
  const [step, setStep] = useState<Step>({ state: "idle" });
  const [token, setToken] = useState("");
  const [selectedDb, setSelectedDb] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [loadingPages, setLoadingPages] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState("");

  const handleConnect = async () => {
    if (!token.trim()) return;
    setConnecting(true);
    setError("");
    try {
      const data: any = await connectorsApi.connectNotion(token.trim());
      const databases: NotionDatabase[] = data.databases || [];
      setStep({ state: "connected", databases });
      if (databases.length > 0) setSelectedDb(databases[0].id);
    } catch (e: any) {
      setError(e.message || "노션 연결에 실패했습니다.");
    } finally {
      setConnecting(false);
    }
  };

  const handleLoadPages = async () => {
    if (!selectedDb) return;
    setLoadingPages(true);
    setError("");
    try {
      const data: any = await connectorsApi.getNotionPages(selectedDb);
      setStep({ state: "pages", pages: data.pages || [], databaseId: selectedDb });
    } catch (e: any) {
      setError(e.message || "페이지 목록을 가져오는데 실패했습니다.");
    } finally {
      setLoadingPages(false);
    }
  };

  const handleSelectPage = async (page: NotionPage) => {
    setLoadingPreview(true);
    setError("");
    try {
      const data: any = await connectorsApi.getNotionPageDetail(page.id);
      setStep({ state: "selected", page, preview: data.content || "" });
    } catch (e: any) {
      setError(e.message || "페이지 내용을 불러오는데 실패했습니다.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleProcess = async (pageId: string) => {
    setProcessing(pageId);
    setError("");
    try {
      await connectorsApi.processNotionPage(pageId);
      onProcessed();
      // 처리된 페이지는 목록으로 돌아가서 상태 업데이트
      if (step.state === "selected") {
        const data: any = await connectorsApi.getNotionPages(step.page.id);
        setStep({ state: "pages", pages: data.pages || [], databaseId: step.page.id });
      }
    } catch (e: any) {
      setError(e.message || "처리에 실패했습니다.");
    } finally {
      setProcessing(null);
    }
  };

  const databases = step.state === "connected" ? step.databases : [];

  return (
    <div className="space-y-4">
      {/* 오류 메시지 */}
      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-lg border border-red-100 dark:border-red-800">
          {error}
        </div>
      )}

      {/* Step 1: 연결 */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <span className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold ${step.state !== "idle" ? "bg-green-500 text-white" : "bg-primary text-white"}`}>
            {step.state !== "idle" ? "✓" : "1"}
          </span>
          Notion API 연결
        </h3>
        <div className="flex gap-2">
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="secret_... (Notion Internal Integration Token)"
            className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
            disabled={step.state !== "idle"}
          />
          {step.state === "idle" ? (
            <button
              onClick={handleConnect}
              disabled={connecting || !token.trim()}
              className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:brightness-95 disabled:opacity-50 flex items-center gap-1"
            >
              {connecting ? (
                <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-sm">link</span>
              )}
              연결
            </button>
          ) : (
            <button
              onClick={() => { setStep({ state: "idle" }); setToken(""); setError(""); }}
              className="px-3 py-2 text-sm text-slate-500 hover:text-red-500 transition-colors"
            >
              재연결
            </button>
          )}
        </div>
      </div>

      {/* Step 2: 데이터베이스 선택 */}
      {(step.state === "connected" || step.state === "pages" || step.state === "selected") && (
        <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <span className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold ${step.state !== "connected" ? "bg-green-500 text-white" : "bg-primary text-white"}`}>
              {step.state !== "connected" ? "✓" : "2"}
            </span>
            데이터베이스 선택
          </h3>
          <div className="flex gap-2">
            <select
              value={selectedDb}
              onChange={(e) => setSelectedDb(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              {(step.state === "connected" ? step.databases : databases).map((db) => (
                <option key={db.id} value={db.id}>{db.title}</option>
              ))}
            </select>
            <button
              onClick={handleLoadPages}
              disabled={loadingPages || !selectedDb}
              className="px-4 py-2 bg-accent/80 text-slate-800 text-sm font-medium rounded-lg hover:bg-accent disabled:opacity-50 flex items-center gap-1"
            >
              {loadingPages ? (
                <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-sm">list</span>
              )}
              목록 가져오기
            </button>
          </div>
        </div>
      )}

      {/* Step 3: 페이지 목록 + 우측 패널 */}
      {(step.state === "pages" || step.state === "selected") && (
        <div className="flex gap-4 min-h-64">
          {/* 페이지 목록 */}
          <div className="flex-1 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 uppercase tracking-wide">
              페이지 목록 ({step.state === "pages" ? step.pages.length : 0}개)
            </div>
            <div className="overflow-y-auto max-h-80 custom-scrollbar">
              {(step.state === "pages" ? step.pages : []).length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">페이지가 없습니다.</div>
              ) : (
                (step.state === "pages" ? step.pages : []).map((page) => (
                  <div
                    key={page.id}
                    onClick={() => handleSelectPage(page)}
                    className={`px-4 py-3 border-b border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-accent/10 transition-colors flex items-center justify-between gap-2 ${
                      step.state === "selected" && step.page.id === page.id ? "bg-primary/5 border-l-2 border-l-primary" : ""
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{page.title}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {page.lastEditedTime ? new Date(page.lastEditedTime).toLocaleDateString("ko-KR") : ""}
                      </p>
                    </div>
                    {page.inRag ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400 shrink-0">
                        RAG 완료
                      </span>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 우측: 미리보기 + 처리 버튼 */}
          {step.state === "selected" && (
            <div className="w-72 border border-slate-200 dark:border-slate-700 rounded-xl flex flex-col overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">미리보기</p>
                <p className="text-sm font-semibold mt-0.5 truncate">{step.page.title}</p>
              </div>
              <div className="flex-1 p-3 overflow-y-auto custom-scrollbar">
                {loadingPreview ? (
                  <div className="flex items-center justify-center h-20">
                    <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
                    {step.preview.slice(0, 500)}{step.preview.length > 500 ? "..." : ""}
                  </p>
                )}
              </div>
              <div className="p-3 border-t border-slate-200 dark:border-slate-700">
                {step.page.inRag ? (
                  <div className="w-full text-center text-sm text-green-600 dark:text-green-400 font-medium py-2">
                    <span className="material-symbols-outlined text-sm mr-1">check_circle</span>
                    이미 RAG에 추가됨
                  </div>
                ) : (
                  <button
                    onClick={() => step.state === "selected" && handleProcess(step.page.id)}
                    disabled={processing === (step.state === "selected" ? step.page.id : "")}
                    className="w-full py-2 bg-primary text-white text-sm font-medium rounded-lg hover:brightness-95 disabled:opacity-50 flex items-center justify-center gap-1"
                  >
                    {processing === (step.state === "selected" ? step.page.id : "") ? (
                      <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-sm">bolt</span>
                    )}
                    RAG에 추가
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
