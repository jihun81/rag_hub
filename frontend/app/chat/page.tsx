"use client";
// RAG 채팅 페이지
import { useState, useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import ChatWindow from "@/components/chat/ChatWindow";
import { documentsApi } from "@/lib/api";
import { Document } from "@/lib/types";

export default function ChatPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState("all");

  useEffect(() => {
    // 문서 목록 가져오기
    documentsApi.list({ size: "100" }).then((res: any) => {
      setDocuments(res.items);
    });
  }, []);

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 flex overflow-hidden">
        {/* 좌측 사이드바 */}
        <aside className="hidden lg:flex w-72 bg-accent/10 dark:bg-accent/5 border-r border-accent/20 flex-col p-6 gap-4 shrink-0 overflow-y-auto">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">AI 검색 설정</h2>
            <p className="text-xs text-slate-400">검색 범위를 지정하고 질문하세요.</p>
          </div>

          <div className="border-t border-accent/20 pt-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">소스 타입 필터</p>
            {[
              { id: "all", icon: "layers", label: "전체 소스" },
              { id: "file", icon: "picture_as_pdf", label: "파일만" },
              { id: "notion", icon: "integration_instructions", label: "Notion만" },
              { id: "gmail", icon: "mail", label: "Gmail만" },
            ].map(({ id, icon, label }) => (
              <button
                key={id}
                onClick={() => setActiveFilter(id)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded transition-colors mb-1 ${activeFilter === id
                  ? "bg-primary text-white"
                  : "text-slate-600 dark:text-slate-400 hover:bg-accent/20"
                  }`}
              >
                <span className="material-symbols-outlined text-sm">{icon}</span>
                {label}
              </button>
            ))}
          </div>

          <div className="border-t border-accent/20 pt-4 flex-1">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">문서 선택</p>
              {selectedDocIds.length > 0 && (
                <button
                  onClick={() => setSelectedDocIds([])}
                  className="text-[10px] text-primary hover:underline"
                >
                  초기화
                </button>
              )}
            </div>
            <div className="space-y-1 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {documents
                .filter(doc => activeFilter === "all" || doc.sourceType === activeFilter)
                .map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => toggleDoc(doc.id)}
                    className={`flex items-center gap-2 px-2 py-2 rounded text-xs cursor-pointer transition-all border ${selectedDocIds.includes(doc.id)
                      ? "bg-primary/5 border-primary/30 text-primary"
                      : "border-transparent text-slate-600 dark:text-slate-400 hover:bg-accent/10"
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedDocIds.includes(doc.id)}
                      onChange={() => { }} // 부모 div의 onClick이 처리
                      className="accent-primary pointer-events-none"
                    />
                    <span className="truncate flex-1">{doc.title}</span>
                  </div>
                ))}
              {documents.length === 0 && (
                <p className="text-[10px] text-slate-400 text-center py-4">등록된 문서가 없습니다.</p>
              )}
            </div>
          </div>

          <div className="mt-auto border-t border-accent/20 pt-4">
            <div className="bg-white dark:bg-slate-900 rounded p-3 border border-accent/20">
              <p className="text-[10px] font-bold text-primary uppercase mb-1">검색 모드</p>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                {selectedDocIds.length > 0
                  ? `${selectedDocIds.length}개의 선택된 문서 내에서만 검색합니다.`
                  : "모든 문서에서 최적의 답변을 찾습니다."}
              </p>
            </div>
          </div>
        </aside>

        {/* 채팅 영역 */}
        <main className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-background-dark">
          <ChatWindow selectedDocIds={selectedDocIds} />
        </main>
      </div>
    </div>
  );
}
