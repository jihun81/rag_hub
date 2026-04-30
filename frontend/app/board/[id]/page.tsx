"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import PostEditor from "@/components/board/PostEditor";
import { boardApi } from "@/lib/api";
import { Post } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";

export default function PostDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();
  const { username } = useAuth();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    boardApi.get(id)
      .then((data) => setPost(data as Post))
      .catch(() => setError("게시글을 불러오는데 실패했습니다."))
      .finally(() => setLoading(false));
  }, [id]);

  const handleUpdate = async (data: { title: string; content: string; tags: string[] }) => {
    const updated = await boardApi.update(id, data) as Post;
    setPost(updated);
    setEditing(false);
  };

  const handleDelete = async () => {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
      await boardApi.delete(id);
      router.push("/board");
    } catch (e: any) {
      setError(e.message || "삭제에 실패했습니다.");
    }
  };

  const handleProcess = async () => {
    if (!post) return;
    setProcessing(true);
    setError("");
    try {
      await boardApi.process(id);
      setPost({ ...post, in_rag: true });
    } catch (e: any) {
      setError(e.message || "RAG 처리에 실패했습니다.");
    } finally {
      setProcessing(false);
    }
  };

  const isOwner = username && post?.author_id === username;

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      <Navbar />
      <div className="max-w-3xl mx-auto px-6 py-8">
        {/* 뒤로가기 */}
        <Link
          href="/board"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-primary transition-colors mb-6"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          게시판으로
        </Link>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-lg border border-red-100 dark:border-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="material-symbols-outlined text-4xl text-primary animate-spin">autorenew</span>
          </div>
        ) : !post ? (
          <div className="text-center py-20 text-slate-400">
            <p>게시글을 찾을 수 없습니다.</p>
          </div>
        ) : editing ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold mb-4">게시글 수정</h2>
            <PostEditor
              initialTitle={post.title}
              initialContent={post.content}
              initialTags={post.tags}
              onSave={handleUpdate}
              onCancel={() => setEditing(false)}
              submitLabel="수정 완료"
            />
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm overflow-hidden">
            {/* 글 헤더 */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-xl font-bold flex-1">{post.title}</h1>
                {post.in_rag && (
                  <span className="shrink-0 flex items-center gap-1 text-[11px] px-2 py-1 bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-full font-medium">
                    <span className="material-symbols-outlined text-xs">check_circle</span>
                    RAG 등록됨
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">person</span>
                  {post.author_id}
                </span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">schedule</span>
                  {post.created_at ? new Date(post.created_at).toLocaleString("ko-KR", {
                    year: "numeric", month: "2-digit", day: "2-digit",
                    hour: "2-digit", minute: "2-digit"
                  }) : "날짜 정보 없음"}
                </span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">visibility</span>
                  {post.view_count || 0}회
                </span>
              </div>

              {/* 태그 */}
              {post.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {post.tags.map((tag) => (
                    <span key={tag} className="text-[11px] px-2 py-0.5 bg-accent/40 dark:bg-accent/20 text-slate-600 dark:text-slate-400 rounded-full">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 본문 */}
            <div className="p-6">
              <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed min-h-[200px]">
                {post.content}
              </div>
            </div>

            {/* 액션 버튼 */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex gap-2">
                {isOwner && (
                  <>
                    <button
                      onClick={() => setEditing(true)}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-primary border border-slate-200 dark:border-slate-700 rounded-lg hover:border-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">edit</span>
                      수정
                    </button>
                    <button
                      onClick={handleDelete}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-red-500 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-red-300 transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                      삭제
                    </button>
                  </>
                )}
              </div>

              {/* RAG 처리 버튼 */}
              {post.in_rag ? (
                <div className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400 font-medium">
                  <span className="material-symbols-outlined text-base">check_circle</span>
                  RAG 지식 베이스에 등록됨
                </div>
              ) : (
                <button
                  onClick={handleProcess}
                  disabled={processing}
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-sm font-medium rounded-xl hover:brightness-95 disabled:opacity-50 shadow-sm"
                >
                  {processing ? (
                    <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                  ) : (
                    <span className="material-symbols-outlined text-sm">bolt</span>
                  )}
                  RAG 지식 베이스에 추가
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
