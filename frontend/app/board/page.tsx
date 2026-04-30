"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import PostEditor from "@/components/board/PostEditor";
import { boardApi } from "@/lib/api";
import { Post, PostListResponse } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";

export default function BoardPage() {
  const { username } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await boardApi.list({ page, size: 20, search: search || undefined }) as PostListResponse;
      setPosts(data.items || []);
      setTotal(data.total || 0);
    } catch (e) {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const handleCreate = async (data: { title: string; content: string; tags: string[] }) => {
    await boardApi.create(data);
    setShowEditor(false);
    setPage(1);
    fetchPosts();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <Navbar />

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* 헤더 */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">게시판</h1>
            <p className="text-sm text-slate-500 mt-1">지식을 공유하고 RAG 지식 베이스에 등록하세요</p>
          </div>
          {username && (
            <button
              onClick={() => setShowEditor(true)}
              className="flex items-center gap-1 px-4 py-2 bg-primary text-white text-sm font-medium rounded-xl hover:brightness-95 shadow-sm"
            >
              <span className="material-symbols-outlined text-sm">edit</span>
              글쓰기
            </button>
          )}
        </div>

        {/* 글쓰기 에디터 */}
        {showEditor && (
          <div className="mb-6 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 bg-white dark:bg-slate-900 shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-base">edit_note</span>
              새 글 작성
            </h2>
            <PostEditor
              onSave={handleCreate}
              onCancel={() => setShowEditor(false)}
              submitLabel="등록"
            />
          </div>
        )}

        {/* 검색 */}
        <form onSubmit={handleSearch} className="flex gap-2 mb-4">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="제목 또는 내용으로 검색"
            className="flex-1 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-accent/60 text-slate-800 dark:text-slate-200 text-sm font-medium rounded-xl hover:bg-accent/80 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">search</span>
          </button>
          {search && (
            <button
              type="button"
              onClick={() => { setSearch(""); setSearchInput(""); setPage(1); }}
              className="px-3 py-2 text-sm text-slate-400 hover:text-red-500 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          )}
        </form>

        {/* 게시글 목록 */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
          {/* 테이블 헤더 */}
          <div className="grid grid-cols-[1fr_80px_80px_60px_80px] px-4 py-2 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
            <span>제목</span>
            <span className="text-center">작성자</span>
            <span className="text-center">날짜</span>
            <span className="text-center">조회</span>
            <span className="text-center">RAG</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <span className="material-symbols-outlined text-3xl text-primary animate-spin">autorenew</span>
            </div>
          ) : posts.length === 0 ? (
            <div className="text-center py-20 text-slate-400">
              <span className="material-symbols-outlined text-5xl text-primary/20 block mb-3">article</span>
              <p className="text-sm">게시글이 없습니다. 첫 번째 글을 작성해보세요!</p>
            </div>
          ) : (
            posts.map((post) => (
              <Link
                key={post.id}
                href={`/board/${post.id}`}
                className="grid grid-cols-[1fr_80px_80px_60px_80px] px-4 py-3 border-b border-slate-100 dark:border-slate-800 hover:bg-accent/5 transition-colors items-center"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-medium truncate">{post.title}</span>
                  {post.tags.length > 0 && (
                    <div className="hidden sm:flex gap-1 shrink-0">
                      {post.tags.slice(0, 2).map((tag) => (
                        <span key={tag} className="text-[10px] px-1.5 py-0.5 bg-accent/40 text-slate-600 dark:text-slate-400 rounded">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="text-xs text-slate-500 text-center truncate">{post.author_id}</span>
                <span className="text-[10px] text-slate-400 text-center">
                  {post.created_at ? new Date(post.created_at).toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit" }) : "-"}
                </span>
                <span className="text-xs text-slate-400 text-center">{post.view_count}</span>
                <div className="flex justify-center">
                  {post.in_rag ? (
                    <span className="material-symbols-outlined text-sm text-green-500">check_circle</span>
                  ) : (
                    <span className="material-symbols-outlined text-sm text-slate-300 dark:text-slate-600">radio_button_unchecked</span>
                  )}
                </div>
              </Link>
            ))
          )}
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 rounded-lg hover:bg-accent/20 disabled:opacity-30 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">chevron_left</span>
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${p === page ? "bg-primary text-white" : "hover:bg-accent/20 text-slate-600 dark:text-slate-400"
                    }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-2 rounded-lg hover:bg-accent/20 disabled:opacity-30 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
          </div>
        )}

        <p className="text-center text-xs text-slate-400 mt-2">총 {total}개 게시글</p>
      </div>
    </div>
  );
}
