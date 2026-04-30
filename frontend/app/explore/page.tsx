"use client";
// 문서 탐색 페이지 - stitch/public_board_explore 기반
import { useState, useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import DocumentCard from "@/components/document/DocumentCard";
import { documentsApi } from "@/lib/api";
import { Document } from "@/lib/types";

const FILTER_TABS = [
  { label: "전체", value: "all" },
  { label: "파일", value: "file" },
  { label: "Notion", value: "notion" },
  { label: "Gmail", value: "gmail" },
];

export default function ExplorePage() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const PAGE_SIZE = 12;

  useEffect(() => {
    const fetchDocs = async () => {
      setLoading(true);
      const params: Record<string, string> = {
        page: String(page),
        size: String(PAGE_SIZE),
        status: "done",
      };
      if (filter !== "all") params.source_type = filter;
      const data: any = await documentsApi.list(params);
      if (page === 1) {
        setDocs(data.items || []);
      } else {
        setDocs((prev) => [...prev, ...(data.items || [])]);
      }
      setTotal(data.total || 0);
      setLoading(false);
    };
    fetchDocs();
  }, [filter, page]);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-[1200px] mx-auto px-4 sm:px-10 py-8">
        {/* 헤더 */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">문서 탐색</h1>
          <p className="text-slate-500 dark:text-slate-400">수집·정제된 문서를 탐색하고 AI에게 질문하세요.</p>
        </div>

        {/* 검색 바 */}
        <div className="mb-6">
          <div className="flex w-full items-stretch rounded border border-primary/30 bg-white dark:bg-slate-800 h-10 overflow-hidden max-w-xl">
            <div className="text-primary flex items-center justify-center pl-3">
              <span className="material-symbols-outlined">search</span>
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 border-none focus:ring-0 bg-transparent text-sm px-3"
              placeholder="문서 제목, 태그로 검색..."
            />
          </div>
        </div>

        {/* 필터 탭 */}
        <div className="flex items-center justify-between mb-8 border-b border-primary/10 pb-4">
          <div className="flex gap-2">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => { setFilter(tab.value); setPage(1); }}
                className={`flex h-9 items-center justify-center rounded px-4 text-sm font-medium transition-colors ${
                  filter === tab.value
                    ? "bg-primary text-white"
                    : "bg-accent/20 dark:bg-accent/10 text-slate-700 dark:text-slate-300 hover:bg-accent/30"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="hidden sm:flex items-center gap-2 text-slate-500 text-sm">
            <span className="material-symbols-outlined text-lg">filter_list</span>
            <span>총 {total}개</span>
          </div>
        </div>

        {/* 카드 그리드 */}
        {loading && page === 1 ? (
          <div className="flex items-center justify-center py-20">
            <span className="material-symbols-outlined text-4xl text-primary animate-spin">autorenew</span>
          </div>
        ) : docs.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <span className="material-symbols-outlined text-5xl text-primary/20 block mb-3">search_off</span>
            <p className="text-sm">처리 완료된 문서가 없습니다.</p>
            <a href="/hub" className="text-primary text-sm font-bold mt-2 block hover:underline">
              문서 허브에서 파일 업로드하기
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {docs
              .filter((d) => !search || d.title.includes(search))
              .map((doc) => (
                <DocumentCard key={doc.id} doc={doc} />
              ))}
          </div>
        )}

        {/* 더 보기 */}
        {docs.length < total && (
          <div className="mt-12 mb-20 flex justify-center">
            <button
              onClick={() => setPage((p) => p + 1)}
              className="flex items-center gap-2 px-8 py-3 rounded border border-primary/50 text-primary font-bold hover:bg-primary/10 transition-colors"
            >
              <span>더 보기</span>
              <span className="material-symbols-outlined">expand_more</span>
            </button>
          </div>
        )}
      </main>

      {/* 푸터 통계 */}
      <footer className="bg-accent/10 dark:bg-slate-900/50 border-t border-primary/10 py-6">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-10 flex justify-center gap-12">
          <div className="flex flex-col items-center">
            <span className="text-2xl font-bold">{total}</span>
            <span className="text-xs text-slate-500 uppercase tracking-widest">처리 완료 문서</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
