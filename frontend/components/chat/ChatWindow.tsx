"use client";
import { useState, useRef, useEffect } from "react";
import { ragApi } from "@/lib/api";
import { ChatMessage, SourceItem } from "@/lib/types";

function SourceCard({ source }: { source: SourceItem }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-primary/20 rounded p-2 text-xs bg-accent/5">
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <span className="font-bold text-primary truncate mr-2">[출처] {source.title}</span>
        <span className="material-symbols-outlined text-sm text-slate-400">
          {open ? "expand_less" : "expand_more"}
        </span>
      </div>
      {open && (
        <p className="mt-2 text-slate-600 dark:text-slate-400 leading-relaxed">
          {source.content}
        </p>
      )}
      <span className="text-[10px] text-slate-400">유사도: {(source.score * 100).toFixed(1)}%</span>
    </div>
  );
}

export default function ChatWindow({ selectedDocIds = [] }: { selectedDocIds?: string[] }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [searchMode, setSearchMode] = useState<"vector" | "hybrid">("vector");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || streaming) return;
    const question = input.trim();
    setInput("");

    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      role: "user",
      content: question,
      createdAt: new Date().toISOString()
    };
    setMessages((prev) => [...prev, userMsg]);

    const aiMsgId = Math.random().toString();
    setMessages((prev) => [...prev, {
      id: aiMsgId, role: "assistant", content: "", createdAt: new Date().toISOString()
    }]);
    setStreaming(true);

    // 필터 구성
    const filters: Record<string, any> = {};
    if (selectedDocIds.length > 0) {
      filters.document_ids = selectedDocIds;
    }

    let sources: SourceItem[] = [];
    try {
      for await (const chunk of ragApi.stream(question, 5, filters, searchMode)) {
        if (chunk.delta) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId ? { ...m, content: m.content + chunk.delta } : m
            )
          );
        }
        if (chunk.sources) {
          sources = chunk.sources as SourceItem[];
        }
        if (chunk.done) {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, sources } : m))
          );
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId ? { ...m, content: "오류가 발생했습니다. 다시 시도해주세요." } : m
        )
      );
    }
    setStreaming(false);
  };

  return (
    <div className="flex flex-col h-full">
      {/* 메시지 목록 */}
      <div className="flex-1 overflow-y-auto custom-scrollbar py-6 px-4 space-y-6">
        {messages.length === 0 && (
          <div className="text-center text-slate-400 mt-20">
            <span className="material-symbols-outlined text-5xl text-primary/30 block mb-3">psychology</span>
            <p className="text-sm font-medium">수집된 문서에 대해 질문해보세요.</p>
            <p className="text-xs mt-1">예: "지난 분기 매출 보고서의 핵심 지표는?"</p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-2xl ${msg.role === "user" ? "order-1" : "order-2"}`}>
              <div className={`px-4 py-3 rounded text-sm leading-relaxed ${msg.role === "user"
                ? "bg-primary text-white ml-12"
                : "bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 mr-12"
                } ${streaming && msg.role === "assistant" && !msg.content ? "streaming-cursor" : ""}`}>
                {msg.content || (streaming ? "" : "...")}
              </div>
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 space-y-1.5 mr-12">
                  {msg.sources.map((src, i) => <SourceCard key={i} source={src} />)}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* 입력창 (Floating Pill) */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-center gap-2 mb-3">
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-[10px] font-bold">
            <button
              onClick={() => setSearchMode("vector")}
              className={`px-3 py-1 rounded-md transition-all ${searchMode === "vector"
                ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                : "text-slate-500 hover:text-slate-700"
                }`}
            >
              기본 검색 (Vector)
            </button>
            <button
              onClick={() => setSearchMode("hybrid")}
              className={`px-3 py-1 rounded-md transition-all ${searchMode === "hybrid"
                ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                : "text-slate-500 hover:text-slate-700"
                }`}
            >
              하이브리드 (Option B)
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg rounded-full px-4 py-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            placeholder={searchMode === "hybrid" ? "키워드와 문맥을 모두 고려하여 검색합니다..." : "문서에 대해 질문하세요..."}
            className="flex-1 bg-transparent text-sm focus:outline-none"
            disabled={streaming}
          />
          <button
            onClick={handleSend}
            disabled={streaming || !input.trim()}
            className="bg-primary disabled:opacity-50 text-white font-bold px-4 py-1.5 rounded-full text-xs shadow-sm hover:brightness-95 transition-all"
          >
            {streaming ? "생성 중..." : "전송"}
          </button>
        </div>
      </div>
    </div>
  );
}
