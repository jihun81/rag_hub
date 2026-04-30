"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";


type AuthContextType = {
    token: string | null;
    username: string | null;
    role: string | null;
    login: (token: string, username: string, role: string) => void;
    logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [token, setToken] = useState<string | null>(null);
    const [username, setUsername] = useState<string | null>(null);
    const [role, setRole] = useState<string | null>(null);

    useEffect(() => {
        // 앱 로드 시 로컬스토리지에서 토큰 가져오기
        const storedToken = localStorage.getItem("token");
        const storedUsername = localStorage.getItem("username");
        const storedRole = localStorage.getItem("role");

        if (storedToken) {
            setToken(storedToken);
            setUsername(storedUsername);
            setRole(storedRole);
        }
    }, []);

    const login = (newToken: string, newUsername: string, newRole: string) => {
        localStorage.setItem("token", newToken);
        localStorage.setItem("username", newUsername);
        localStorage.setItem("role", newRole);
        // 미들웨어(서버사이드)에서 읽을 수 있도록 쿠키에도 저장
        document.cookie = `token=${newToken}; path=/; max-age=86400; SameSite=Lax`;
        setToken(newToken);
        setUsername(newUsername);
        setRole(newRole);
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        localStorage.removeItem("role");
        document.cookie = "token=; path=/; max-age=0";
        setToken(null);
        setUsername(null);
        setRole(null);
    };

    return (
        <AuthContext.Provider value={{ token, username, role, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}
