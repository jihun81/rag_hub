"use client";

import { useEffect, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import { usersApi, adminApi } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";

export default function AdminUsersPage() {
    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddForm, setShowAddForm] = useState(false);
    const { role } = useAuth();
    const router = useRouter();

    // New User Form State
    const [companies, setCompanies] = useState<any[]>([]);
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const [companyCode, setCompanyCode] = useState("");
    const [department, setDepartment] = useState("");
    const [newUserRole, setNewUserRole] = useState("user");

    const fetchUsers = async () => {
        try {
            const [userData, companyData] = await Promise.all([
                usersApi.list(),
                adminApi.listCompanies()
            ]);
            setUsers(userData as any[]);
            setCompanies(companyData as any[]);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (role !== "admin") {
            router.push("/");
            return;
        }
        fetchUsers();
    }, [role, router]);

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await usersApi.create({
                username,
                password,
                name,
                company_code: companyCode,
                department,
                role: newUserRole,
            });
            setShowAddForm(false);
            setUsername("");
            setPassword("");
            setName("");
            setCompanyCode("");
            setDepartment("");
            setNewUserRole("user");
            fetchUsers();
        } catch (e: any) {
            alert("사용자 추가 실패: " + e.message);
        }
    };

    if (role !== "admin") return null;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background-dark">
            <Navbar />
            <main className="max-w-5xl mx-auto py-8 px-4">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">사용자 관리</h1>
                        <p className="text-sm text-slate-500">RAG 시스템에 접근할 수 있는 사용자를 관리합니다.</p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => router.push("/admin/companies")}
                            className="bg-accent/20 hover:bg-accent/30 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl text-sm font-medium transition-colors"
                        >
                            업체 관리 바로가기
                        </button>
                        <button
                            onClick={() => setShowAddForm(!showAddForm)}
                            className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
                        >
                            <span className="material-symbols-outlined text-sm">{showAddForm ? "close" : "add"}</span>
                            {showAddForm ? "취소" : "새 사용자 추가"}
                        </button>
                    </div>
                </div>

                {showAddForm && (
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 mb-8 overflow-visible">
                        <h2 className="text-lg font-bold mb-4">새 사용자 등록</h2>
                        <form onSubmit={handleAddUser} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">아이디 (ID)</label>
                                <input required value={username} onChange={e => setUsername(e.target.value)} className="w-full h-10 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">비밀번호</label>
                                <input required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full h-10 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">이름</label>
                                <input required value={name} onChange={e => setName(e.target.value)} className="w-full h-10 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">권한</label>
                                <select value={newUserRole} onChange={e => setNewUserRole(e.target.value)} className="w-full h-10 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm">
                                    <option value="user">일반 사용자</option>
                                    <option value="admin">관리자</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">소속 업체</label>
                                <select
                                    required
                                    value={companyCode}
                                    onChange={e => setCompanyCode(e.target.value)}
                                    className="w-full h-10 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm"
                                >
                                    <option value="">업체 선택 필수</option>
                                    {companies.map(c => (
                                        <option key={c.code} value={c.code}>{c.name} ({c.code})</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">부서 (선택)</label>
                                <input value={department} onChange={e => setDepartment(e.target.value)} className="w-full h-10 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm" />
                            </div>
                            <div className="md:col-span-2 mt-2">
                                <button type="submit" className="bg-primary text-white h-11 px-4 py-2 rounded-xl text-sm font-bold hover:bg-primary-dark shadow-lg shadow-primary/20 transition-all w-full">
                                    등록 완료
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th className="px-6 py-4 font-medium text-slate-500">ID</th>
                                    <th className="px-6 py-4 font-medium text-slate-500">이름</th>
                                    <th className="px-6 py-4 font-medium text-slate-500">소속 업체</th>
                                    <th className="px-6 py-4 font-medium text-slate-500">부서</th>
                                    <th className="px-6 py-4 font-medium text-slate-500">권한</th>
                                    <th className="px-6 py-4 font-medium text-slate-500 text-right">가입일</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {loading ? (
                                    <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">로딩 중...</td></tr>
                                ) : users.length === 0 ? (
                                    <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">등록된 사용자가 없습니다.</td></tr>
                                ) : (
                                    users.map(user => (
                                        <tr key={user.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                            <td className="px-6 py-4 font-medium dark:text-slate-300">{user.username}</td>
                                            <td className="px-6 py-4 dark:text-slate-300">{user.name}</td>
                                            <td className="px-6 py-4 text-slate-500">
                                                <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded mr-2">{user.company_code}</span>
                                                {companies.find(c => c.code === user.company_code)?.name}
                                            </td>
                                            <td className="px-6 py-4 text-slate-500">{user.department || "-"}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${user.role === 'admin'
                                                    ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                    }`}>
                                                    {user.role}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-slate-500 text-xs text-right">
                                                {new Date(user.created_at).toLocaleDateString()}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    );
}
