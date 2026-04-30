"use client";

import { useState, useEffect } from "react";
import Navbar from "@/components/layout/Navbar";
import { adminApi } from "@/lib/api";

export default function AdminCompaniesPage() {
    const [companies, setCompanies] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [newCompany, setNewCompany] = useState({ code: "", name: "" });
    const [error, setError] = useState("");

    const fetchCompanies = async () => {
        try {
            setLoading(true);
            const data = await adminApi.listCompanies();
            setCompanies(data);
        } catch (err: any) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCompanies();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        try {
            await adminApi.createCompany(newCompany);
            setNewCompany({ code: "", name: "" });
            fetchCompanies();
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleDelete = async (code: string) => {
        if (!confirm("정말 삭제하시겠습니까? 관련 사용자 정보가 영향을 받을 수 있습니다.")) return;
        try {
            await adminApi.deleteCompany(code);
            fetchCompanies();
        } catch (err: any) {
            alert(err.message);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-background-dark">
            <Navbar />
            <div className="max-w-5xl mx-auto py-10 px-6">
                <div className="flex justify-between items-end mb-10">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">업체 관리</h1>
                        <p className="text-slate-500 mt-2">시스템에 등록된 업체 코드를 관리합니다. 등록된 업체만 회원가입이 가능합니다.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* 등록 폼 */}
                    <div className="md:col-span-1">
                        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 sticky top-24">
                            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary">add_business</span>
                                새 업체 등록
                            </h2>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">업체코드</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="예: CO001"
                                        value={newCompany.code}
                                        onChange={(e) => setNewCompany({ ...newCompany, code: e.target.value })}
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">업체명</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="예: (주)안티그래비티"
                                        value={newCompany.name}
                                        onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                    />
                                </div>
                                {error && <p className="text-xs text-red-500">{error}</p>}
                                <button
                                    type="submit"
                                    className="w-full h-11 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg shadow-primary/20 transition-all active:scale-95"
                                >
                                    등록하기
                                </button>
                            </form>
                        </div>
                    </div>

                    {/* 목록 */}
                    <div className="md:col-span-2">
                        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">업체코드</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">업체명</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">등록일</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">관리</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {loading ? (
                                        <tr><td colSpan={4} className="py-20 text-center text-slate-400">로딩 중...</td></tr>
                                    ) : companies.length === 0 ? (
                                        <tr><td colSpan={4} className="py-20 text-center text-slate-400">등록된 업체가 없습니다.</td></tr>
                                    ) : (
                                        companies.map((company) => (
                                            <tr key={company.code} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                                <td className="px-6 py-4 font-mono font-medium text-primary">{company.code}</td>
                                                <td className="px-6 py-4 font-semibold">{company.name}</td>
                                                <td className="px-6 py-4 text-sm text-slate-500">{new Date(company.created_at).toLocaleDateString()}</td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        onClick={() => handleDelete(company.code)}
                                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all ml-auto"
                                                    >
                                                        <span className="material-symbols-outlined text-sm">delete</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
