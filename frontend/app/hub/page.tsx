"use client";
// 문서 허브 - stitch/dashboard_&_editor 기반
import { useState, useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import FileUploader from "@/components/document/FileUploader";
import DocumentCard from "@/components/document/DocumentCard";
import { StatusBadge } from "@/components/ui/Badge";
import NotionPanel from "@/components/connector/NotionPanel";
import GmailPanel from "@/components/connector/GmailPanel";
import OutlookPanel from "@/components/connector/OutlookPanel";
import { documentsApi, connectionsApi } from "@/lib/api";
import { Document, ProcessingStatus } from "@/lib/types";

const FILTER_TABS: { label: string; value: ProcessingStatus | "all" }[] = [
  { label: "전체", value: "all" },
  { label: "처리중", value: "processing" },
  { label: "완료", value: "done" },
  { label: "오류", value: "error" },
];

export default function HubPage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<"all" | ProcessingStatus>("all");
  const [source, setSource] = useState("all");
  const [loading, setLoading] = useState(true);

  // 커넥션 관련 상태
  const [connections, setConnections] = useState<any[]>([]);
  const [selectedConnId, setSelectedConnId] = useState<string>("all");
  const [showCreateConn, setShowCreateConn] = useState(false);
  const [newConn, setNewConn] = useState({ name: "", description: "" });

  const fetchConnections = async () => {
    try {
      const data = await connectionsApi.list();
      setConnections(data);
    } catch (e) {
      console.error("Connections fetch failed", e);
    }
  };

  const fetchDocs = async () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (filter !== "all") params.status = filter;
    if (source !== "all") params.source_type = source;
    if (selectedConnId !== "all") params.connection_id = selectedConnId;

    const data: any = await documentsApi.list(params);
    setDocs(data.items || []);
    setTotal(data.total || 0);
    setLoading(false);
  };

  useEffect(() => {
    fetchConnections();
  }, []);

  useEffect(() => {
    fetchDocs();
  }, [filter, source, selectedConnId]);

  const handleDelete = async (id: string) => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    await documentsApi.delete(id);
    fetchDocs();
  };

  const handleReprocess = async (id: string) => {
    await documentsApi.reprocess(id);
    fetchDocs();
  };

  const handleCreateConn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const conn = await connectionsApi.create(newConn);
      setConnections([...connections, conn]);
      setSelectedConnId(conn.id);
      setShowCreateConn(false);
      setNewConn({ name: "", description: "" });
    } catch (e: any) {
      alert("커넥션 생성 실패: " + e.message);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="flex h-[calc(100vh-4rem)] overflow-hidden">

        {/* 사이드바 */}
        <aside className="w-64 bg-accent/30 dark:bg-accent/10 border-r border-accent/20 flex flex-col shrink-0">
          <div className="p-6">
            <h1 className="text-lg font-bold tracking-tight">문서 허브</h1>
            <p className="text-xs text-slate-500 uppercase tracking-widest mt-1">Knowledge Base</p>
          </div>
          <nav className="flex-1 px-4 space-y-1 overflow-y-auto custom-scrollbar">
            <div className="pb-2">
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">데이터 소스</p>
              {[
                { icon: "layers", label: "전체 문서", val: "all" },
                { icon: "picture_as_pdf", label: "파일 업로드", val: "file" },
                { icon: "integration_instructions", label: "Notion", val: "notion" },
                { icon: "mail", label: "Gmail", val: "gmail" },
                { icon: "mark_email_read", label: "Outlook", val: "outlook" },
              ].map(({ icon, label, val }) => (
                <button
                  key={val}
                  onClick={() => setSource(val)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded transition-colors ${source === val
                      ? "bg-primary/20 text-slate-900 dark:text-white"
                      : "hover:bg-accent/20"
                    }`}
                >
                  <span className={`material-symbols-outlined ${source === val ? "text-primary" : "text-slate-500"}`}>
                    {icon}
                  </span>
                  {label}
                </button>
              ))}
            </div>

            <div className="pt-4 pb-2">
              <div className="flex justify-between items-center px-3 mb-2">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">커넥션 (KB)</p>
                <button onClick={() => setShowCreateConn(true)} className="text-primary hover:text-primary-dark">
                  <span className="material-symbols-outlined text-sm">add_circle</span>
                </button>
              </div>
              <button
                onClick={() => setSelectedConnId("all")}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded transition-colors ${selectedConnId === "all" ? "bg-primary/10 text-primary" : "hover:bg-accent/10"
                  }`}
              >
                <span className="material-symbols-outlined text-sm">hub</span>
                전체 커넥션
              </button>
              {connections.map((conn) => (
                <button
                  key={conn.id}
                  onClick={() => setSelectedConnId(conn.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded transition-colors ${selectedConnId === conn.id
                      ? "bg-primary/20 text-slate-900 dark:text-white"
                      : "hover:bg-accent/20"
                    }`}
                >
                  <span className={`material-symbols-outlined text-sm ${selectedConnId === conn.id ? "text-primary" : "text-slate-400"}`}>
                    folder_special
                  </span>
                  <span className="truncate">{conn.name}</span>
                </button>
              ))}
            </div>

            <div className="pt-4 pb-1">
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">통계</p>
            </div>
            <div className="px-3 py-2 text-xs text-slate-500 space-y-1">
              <div className="flex justify-between"><span>총 문서</span><span className="font-bold">{total}</span></div>
              <div className="flex justify-between"><span>완료</span><span className="font-bold text-green-600">{docs.filter(d => d.status === "done").length}</span></div>
              <div className="flex justify-between"><span>처리중</span><span className="font-bold text-primary">{docs.filter(d => d.status === "processing").length}</span></div>
            </div>
          </nav>
        </aside>

        {/* 메인 */}
        <main className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-background-dark">
          {/* 툴바 */}
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
            <div className="flex items-center gap-4">
              {/* 상태 필터 */}
              <div className="flex gap-1 bg-white dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setFilter(tab.value)}
                    className={`flex h-8 items-center justify-center rounded px-3 text-xs font-bold transition-all ${filter === tab.value
                        ? "bg-primary text-white shadow-md shadow-primary/20"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-400">{total}개 문서</span>
              <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1"></div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">filter_alt</span>
                현재 필터: <span className="text-primary font-bold">
                  {connections.find(c => c.id === selectedConnId)?.name || "전체 커넥션"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
            {/* 커넥션 생성 모달/패널 (간이) */}
            {showCreateConn && (
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary">add_box</span>
                    새 커넥션(지식 창고) 만들기
                  </h3>
                  <form onSubmit={handleCreateConn} className="flex flex-wrap gap-3">
                    <input
                      required
                      placeholder="커넥션 이름 (예: 법무팀 매뉴얼)"
                      value={newConn.name}
                      onChange={e => setNewConn({ ...newConn, name: e.target.value })}
                      className="flex-1 min-w-[200px] h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <input
                      placeholder="설명 (선택)"
                      value={newConn.description}
                      onChange={e => setNewConn({ ...newConn, description: e.target.value })}
                      className="flex-1 min-w-[200px] h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <button type="submit" className="bg-primary text-white px-6 rounded-xl font-bold hover:bg-primary-dark transition-all">생성</button>
                    <button type="button" onClick={() => setShowCreateConn(false)} className="px-4 text-slate-500 hover:text-slate-800 dark:hover:text-white text-sm">취소</button>
                  </form>
                </div>
              </div>
            )}

            {/* 소스별 패널 분기 */}
            {source === "notion" ? (
              <NotionPanel onProcessed={() => setTimeout(fetchDocs, 1000)} />
            ) : source === "gmail" ? (
              <GmailPanel onProcessed={() => setTimeout(fetchDocs, 1000)} />
            ) : source === "outlook" ? (
              <OutlookPanel onProcessed={() => setTimeout(fetchDocs, 1000)} />
            ) : (
              <>
                {/* 파일 업로드 영역 (file 또는 all 탭) */}
                {(source === "file" || source === "all") && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center mb-1 px-1">
                      <span className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">upload_file</span>
                        {selectedConnId === "all" ? "파일 직접 업로드 (전체)" : `'${connections.find(c => c.id === selectedConnId)?.name}'에 업로드`}
                      </span>
                      {selectedConnId === "all" && (
                        <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-100 italic">
                          * 커넥션을 선택하지 않으면 분류되지 않습니다.
                        </span>
                      )}
                    </div>
                    <FileUploader
                      onUploaded={() => setTimeout(fetchDocs, 1000)}
                      connectionId={selectedConnId === "all" ? undefined : selectedConnId}
                    />
                  </div>
                )}

                {/* 문서 그리드 */}
                {loading ? (
                  <div className="flex items-center justify-center py-20">
                    <span className="material-symbols-outlined text-4xl text-primary animate-spin">autorenew</span>
                  </div>
                ) : docs.length === 0 ? (
                  <div className="text-center py-20 text-slate-400">
                    <span className="material-symbols-outlined text-5xl text-primary/20 block mb-3">folder_open</span>
                    <p className="text-sm">문서가 없습니다. 파일을 업로드하거나 소스를 연결하세요.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {docs.map((doc) => (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        onDelete={handleDelete}
                        onReprocess={handleReprocess}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
