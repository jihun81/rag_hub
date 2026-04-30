"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

// stitch/home_page/code.html line 48 기반
export default function Navbar() {
  const pathname = usePathname();
  const { token, role, username, logout } = useAuth();
  const navLinks = [
    { href: "/hub", label: "문서 허브" },
    { href: "/explore", label: "탐색" },
    { href: "/chat", label: "AI 검색" },
    { href: "/board", label: "게시판" },
  ];

  if (role === "admin") {
    navLinks.push({ href: "/admin/users", label: "사용자 관리" });
  }

  return (
    <nav className="sticky top-0 z-50 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md border-b border-neutral-border dark:border-white/10">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* 로고 */}
        <Link href="/" className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-3xl">hub</span>
          <span className="font-bold text-xl tracking-tight text-black dark:text-white uppercase">
            RAG Hub
          </span>
        </Link>

        {/* 메뉴 */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors ${pathname?.startsWith(link.href)
                  ? "text-primary"
                  : "hover:text-primary text-slate-600 dark:text-slate-400"
                }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* 액션 */}
        <div className="flex items-center gap-3">
          {token ? (
            <>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300 hidden sm:inline-block">
                {username} 님
              </span>
              <button
                onClick={logout}
                className="text-sm font-medium hover:text-red-500 text-slate-600 dark:text-slate-400 transition-colors mr-2"
              >
                로그아웃
              </button>
              <Link
                href="/hub"
                className="bg-primary flex items-center gap-1 hover:brightness-95 text-white text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all"
              >
                <span className="material-symbols-outlined text-sm">add</span> 문서
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="bg-primary flex items-center gap-1 hover:brightness-95 text-white text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all"
            >
              로그인
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
