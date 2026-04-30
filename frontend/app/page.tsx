"use client";
// 홈 랜딩 페이지
// stitch/home_page/code.html 기반
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";

const FEATURES = [
  {
    icon: "attach_file",
    title: "수집 (Gather)",
    desc: "이메일, 노션, PDF, Excel 등 다양한 소스의 문서를 한 곳에 모읍니다.",
  },
  {
    icon: "auto_fix_high",
    title: "정제 (Refine)",
    desc: "노이즈 제거, 구조화, 시맨틱 청킹으로 AI가 이해하기 좋은 형태로 전처리합니다.",
  },
  {
    icon: "psychology",
    title: "맥락 부여 (Contextual Retrieval)",
    desc: "개별 청크에 문서 전체의 맥락을 부여하여 벡터 검색의 정확도를 비약적으로 높입니다.",
  },
  {
    icon: "search",
    title: "검색 (Search)",
    desc: "자연어 질문만으로 벡터 DB에서 관련 내용을 찾아 정확한 답변을 생성합니다.",
  },
];

const SOURCES = [
  { icon: "picture_as_pdf", label: "PDF" },
  { icon: "article", label: "DOCX" },
  { icon: "table_chart", label: "Excel" },
  { icon: "slideshow", label: "PPT" },
  { icon: "integration_instructions", label: "Notion" },
  { icon: "mail", label: "Gmail" },
  { icon: "text_snippet", label: "TXT/MD" },
  { icon: "data_table", label: "CSV" },
];

export default function HomePage() {
  const { token } = useAuth();

  return (
    <div className="min-h-screen">
      <Navbar />

      {/* Hero */}
      <header className="relative overflow-hidden pt-16 pb-24 md:pt-32 md:pb-40">
        <div className="absolute inset-0 z-0">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-accent/10 -skew-x-12 translate-x-1/4" />
        </div>
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-16">
            <div className="flex-1 text-center lg:text-left">
              <h1 className="text-5xl md:text-7xl font-black text-black dark:text-white leading-[1.1] tracking-tight mb-6">
                분산된 지식을{" "}
                <span className="text-primary">AI가 검색</span>할 수 있게.
              </h1>
              <p className="text-lg md:text-xl text-neutral-text dark:text-slate-300 mb-10 max-w-2xl leading-relaxed">
                이메일, 노션, PDF, Excel 파일을 한 곳에 수집하고 전처리하여
                RAG 벡터 DB에 저장합니다. AI가 정확하게 검색하고 활용할 수 있는 지식 허브입니다.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <Link
                  href={token ? "/hub" : "/login"}
                  className="bg-primary hover:brightness-90 text-white font-bold px-8 py-4 rounded text-lg transition-all w-full sm:w-auto text-center"
                >
                  {token ? "문서 허브 시작하기" : "로그인하고 시작하기"}
                </Link>
                <Link
                  href={token ? "/chat" : "/login"}
                  className="bg-accent/20 hover:bg-accent/30 text-slate-800 dark:text-slate-200 font-bold px-8 py-4 rounded text-lg transition-all w-full sm:w-auto text-center"
                >
                  AI 검색 체험
                </Link>
              </div>
            </div>
            {/* 아키텍처 다이어그램 카드 */}
            <div className="flex-1 w-full max-w-lg">
              <div className="bg-white dark:bg-slate-900 rounded-lg shadow-2xl border border-neutral-border dark:border-white/10 p-6">
                <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-4">처리 파이프라인</p>
                {["수집 (Notion, Gmail, PDF...)", "파싱 → 정제 → 청킹", "HyDE 재작성 → 임베딩", "ChromaDB 벡터 저장", "자연어 질문 → RAG 답변"].map((step, i) => (
                  <div key={i} className="flex items-center gap-3 mb-3">
                    <div className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </div>
                    <span className="text-sm text-slate-700 dark:text-slate-300">{step}</span>
                    {i < 4 && <div className="ml-auto text-primary text-xs">↓</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Features */}
      <section className="py-24 bg-white dark:bg-background-dark/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-3xl md:text-4xl font-bold text-black dark:text-white mb-4">
              RAG 최적화 4단계
            </h2>
            <div className="w-20 h-1 bg-accent mx-auto mb-6" />
            <p className="text-neutral-text dark:text-slate-400 max-w-2xl mx-auto">
              단순히 파일을 저장하는 것이 아닙니다. AI가 정확히 검색할 수 있도록 최적화합니다.
            </p>
          </div>
          <div className="grid md:grid-cols-4 gap-8">
            {FEATURES.map((f) => (
              <div key={f.title} className="group">
                <div className="w-14 h-14 bg-accent/10 rounded flex items-center justify-center mb-6 group-hover:bg-primary transition-colors duration-300">
                  <span className="material-symbols-outlined text-primary group-hover:text-white transition-colors duration-300">
                    {f.icon}
                  </span>
                </div>
                <h3 className="text-xl font-bold mb-3">{f.title}</h3>
                <p className="text-neutral-text dark:text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 지원 소스 */}
      <section className="py-24 bg-background-light dark:bg-background-dark">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-black dark:text-white mb-4 text-center">지원 소스</h2>
          <p className="text-neutral-text dark:text-slate-400 text-center mb-12">
            다양한 형식의 문서와 플랫폼을 지원합니다.
          </p>
          <div className="grid grid-cols-4 md:grid-cols-8 gap-6">
            {SOURCES.map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-2 group">
                <div className="w-12 h-12 bg-white dark:bg-slate-900 rounded border border-neutral-border dark:border-white/10 flex items-center justify-center group-hover:border-primary transition-colors">
                  <span className="material-symbols-outlined text-slate-400 group-hover:text-primary transition-colors">
                    {s.icon}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 uppercase">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="max-w-5xl mx-auto px-6">
          <div className="bg-accent/20 dark:bg-slate-800/50 p-12 md:p-20 rounded-xl text-center border border-accent/30">
            <h2 className="text-4xl font-black text-black dark:text-white mb-6">지금 시작하세요</h2>
            <p className="text-lg text-neutral-text dark:text-slate-300 mb-10 max-w-xl mx-auto">
              문서를 업로드하고 AI가 검색할 수 있는 지식 베이스를 구축해보세요.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Link href={token ? "/hub" : "/login"} className="bg-primary hover:brightness-90 text-white font-bold px-10 py-4 rounded transition-all text-center">
                문서 업로드 시작
              </Link>
              <Link href={token ? "/explore" : "/login"} className="bg-white dark:bg-background-dark border border-neutral-border dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/5 text-black dark:text-white font-bold px-10 py-4 rounded transition-all text-center">
                문서 탐색
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-white dark:bg-background-dark py-12 border-t border-neutral-border dark:border-white/10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-2xl">hub</span>
            <span className="font-bold text-lg tracking-tight text-black dark:text-white uppercase">RAG Hub</span>
          </div>
          <p className="text-xs text-slate-400">RAG Knowledge Hub · Built with Claude Sonnet 4.6</p>
        </div>
      </footer>
    </div>
  );
}
