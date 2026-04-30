"use client";
import { useState, useEffect } from "react";
import { connectorsApi } from "@/lib/api";
import { GmailMessage } from "@/lib/types";

type Step =
  | { state: "idle" }
  | { state: "connected"; messages: GmailMessage[] };

interface Props {
  onProcessed: () => void;
}

export default function GmailPanel({ onProcessed }: Props) {
  const [step, setStep] = useState<Step>({ state: "idle" });
  const [setup, setSetup] = useState({ clientId: "", clientSecret: "", redirectUri: "http://localhost:3000/api/auth/google/callback" });
  const [query, setQuery] = useState("label:inbox");
  const [selectedMsg, setSelectedMsg] = useState<(GmailMessage & { content?: string }) | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState("");

  const checkConnection = async () => {
    try {
      const connectors: any = await connectorsApi.list();
      const gmail = connectors.find((c: any) => c.connector === "gmail");
      if (gmail && gmail.is_active) {
        setStep({ state: "connected", messages: [] });
        handleLoadMessages(true);
      }
    } catch (e) { }
  };

  useEffect(() => {
    // URL에서 code 확인 (OAuth 콜백 처리)
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get("code");
    if (code) {
      handleCallback(code);
    }
    checkConnection();
  }, []);

  const handleCallback = async (code: string) => {
    setLoading(true);
    setError("");
    try {
      await connectorsApi.gmailCallback(code);
      // URL에서 code 제거
      if (typeof window !== "undefined") {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      setStep({ state: "connected", messages: [] });
      handleLoadMessages(true);
    } catch (e: any) {
      setError("인증 처리에 실패했습니다: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res: any = await connectorsApi.connectGmail({
        client_id: setup.clientId,
        client_secret: setup.clientSecret,
        redirect_uri: setup.redirectUri
      });

      if (res.auth_url) {
        // 구글 로그인창으로 이동
        window.location.href = res.auth_url;
      } else {
        setStep({ state: "connected", messages: [] });
        handleLoadMessages(true);
      }
    } catch (e: any) {
      setError(e.message || "Gmail 연결에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMessages = async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const data: any = await connectorsApi.getGmailMessages(query);
      setStep({ state: "connected", messages: data.messages || [] });
      setSelectedMsg(null);
    } catch (e: any) {
      if (!silent) setError(e.message || "Gmail 목록을 가져오는데 실패했습니다.");
      setStep({ state: "idle" });
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleSelectMessage = async (msg: GmailMessage) => {
    setLoadingDetail(true);
    setError("");
    try {
      const data: any = await connectorsApi.getGmailMessageDetail(msg.id);
      setSelectedMsg({ ...msg, content: data.content || "" });
    } catch (e: any) {
      setError(e.message || "메일 내용을 불러오는데 실패했습니다.");
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleProcess = async (msgId: string) => {
    setProcessing(msgId);
    setError("");
    try {
      await connectorsApi.processGmailMessage(msgId);
      onProcessed();
      if (step.state === "connected") {
        setStep({
          ...step,
          messages: step.messages.map((m) => m.id === msgId ? { ...m, inRag: true } : m)
        });
      }
      if (selectedMsg?.id === msgId) {
        setSelectedMsg((prev) => prev ? { ...prev, inRag: true } : null);
      }
    } catch (e: any) {
      setError(e.message || "처리에 실패했습니다.");
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="space-y-4">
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
          Gmail 서비스 구성 및 연결
        </h3>

        {step.state === "idle" ? (
          <form onSubmit={handleConnect} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Google Client ID</label>
                <input
                  required
                  placeholder="지메일 클라이언트 ID"
                  value={setup.clientId}
                  onChange={e => setSetup({ ...setup, clientId: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Google Client Secret</label>
                <input
                  required
                  type="password"
                  placeholder="보안 비밀번호"
                  value={setup.clientSecret}
                  onChange={e => setSetup({ ...setup, clientSecret: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase">Redirect URI</label>
              <input
                required
                placeholder="리디렉션 URL"
                value={setup.redirectUri}
                onChange={e => setSetup({ ...setup, redirectUri: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-primary text-white text-sm font-bold rounded-xl hover:brightness-95 disabled:opacity-50 shadow-sm"
              >
                {loading ? "연결 중..." : "커넥터 활성화"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-red-500">mail</span>
              <div>
                <p className="text-sm font-medium">Google OAuth2 연동 완료</p>
                <p className="text-[10px] text-slate-500">지메일 데이터를 검색할 준비가 되었습니다.</p>
              </div>
            </div>
            <span className="text-xs font-bold text-green-600 flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">check_circle</span>
              활성 상태
            </span>
          </div>
        )}
      </div>

      {step.state === "connected" && (
        <>
          {/* Step 2: 검색 및 목록 */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <span className="w-5 h-5 bg-primary text-white rounded-full text-[10px] flex items-center justify-center font-bold">2</span>
              메일 검색 및 목록 조회
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="검색어 (예: from:google, label:inbox)"
                className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none"
              />
              <button
                onClick={() => handleLoadMessages()}
                disabled={loading}
                className="px-4 py-2 bg-accent/80 text-slate-800 text-sm font-medium rounded-lg hover:bg-accent disabled:opacity-50"
              >
                검색
              </button>
            </div>
          </div>

          {/* 메일 목록 + 우측 패널 */}
          <div className="flex gap-4 min-h-64">
            {/* 메일 목록 */}
            <div className="flex-1 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 uppercase">
                메일 목록 ({step.messages.length}개)
              </div>
              <div className="overflow-y-auto max-h-80 custom-scrollbar">
                {step.messages.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-sm">메일이 없습니다.</div>
                ) : (
                  step.messages.map((msg) => (
                    <div
                      key={msg.id}
                      onClick={() => handleSelectMessage(msg)}
                      className={`px-4 py-3 border-b border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-accent/10 ${selectedMsg?.id === msg.id ? "bg-primary/5 border-l-2 border-l-primary" : ""
                        }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{msg.subject}</p>
                        <p className="text-[10px] text-slate-500 truncate">{msg.from}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 우측 패널 */}
            {selectedMsg && (
              <div className="w-72 border border-slate-200 dark:border-slate-700 rounded-xl flex flex-col overflow-hidden">
                <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-500">미리보기</p>
                  <p className="text-sm font-semibold truncate">{selectedMsg.subject}</p>
                </div>
                <div className="flex-1 p-3 overflow-y-auto text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {loadingDetail ? "로딩 중..." : (selectedMsg.content || "").slice(0, 500)}
                </div>
                <div className="p-3 border-t border-slate-200">
                  {selectedMsg.inRag ? (
                    <div className="text-center text-xs text-green-600 font-bold py-2">RAG 완료</div>
                  ) : (
                    <button
                      onClick={() => handleProcess(selectedMsg.id)}
                      disabled={!!processing}
                      className="w-full py-2 bg-primary text-white text-sm font-bold rounded-lg"
                    >
                      RAG에 추가
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
