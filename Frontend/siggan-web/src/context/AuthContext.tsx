import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { login as loginApi, logout as logoutApi, me as meApi } from '../services/api';

interface User {
  id: string;
  email: string;
  nombre: string;
  apellidos: string;
  rol: string;
  esSuperAdmin?: boolean;
  esPrimario?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>(null!);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // La sesión vive en una cookie httpOnly (invisible a JS) — al montar la app se consulta
  // me() para saber si ya hay sesión activa, en vez de leer un token de localStorage.
  useEffect(() => {
    meApi()
      .then((res) => setUser(res.data.usuario))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await loginApi(email, password);
    setUser(res.data.usuario);
  };

  const logout = async () => {
    try { await logoutApi(); } catch { /* la cookie puede ya estar vencida */ }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
