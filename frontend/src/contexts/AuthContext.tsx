import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Profile } from '../types';
import { refreshSession } from '../services/api';
import { authApi, usersApi } from '../services/endpoints';
import { session } from '../services/session';

export interface SignupInput {
  email: string;
  password: string;
  fullName: string;
  acceptTerms: boolean;
  phone?: string;
  birthDate?: string;
  country?: string;
  marketingOptIn?: boolean;
  investorProfile?: 'CONSERVADOR' | 'MODERADO' | 'ARROJADO';
  experienceLevel?: 'BASIC' | 'ADVANCED';
  desiredMonthlyIncome?: number;
}

interface AuthContextValue {
  /** 'checking': confirmando com o servidor se a sessão do navegador ainda vale. */
  status: 'checking' | 'in' | 'out';
  /** Por que a pessoa voltou para o login, quando não foi ela que saiu. */
  notice: string | null;
  profile: Profile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: SignupInput) => Promise<void>;
  logout: () => void;
  expire: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<AuthContextValue['status']>(() => (session.exists() ? 'checking' : 'out'));
  const [notice, setNotice] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshProfile = useCallback(async () => {
    try {
      const { data } = await usersApi.me();
      setProfile(data);
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (status === 'in') void refreshProfile();
  }, [status, refreshProfile]);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const { data } = await authApi.login({ email, password });
      session.open(data, true);
      setNotice(null);
      setStatus('in');
      await refreshProfile();
    } finally {
      setLoading(false);
    }
  }, [refreshProfile]);

  const register = useCallback(
    async (input: SignupInput) => {
      setLoading(true);
      try {
        await authApi.register({ ...input });
        await login(input.email, input.password);
      } finally {
        setLoading(false);
      }
    },
    [login],
  );

  /** Limpa esta aba. O cache sai junto: a próxima pessoa não pode ver os dados desta. */
  const leave = useCallback((reason: string | null) => {
    session.close();
    qc.clear();
    setNotice(reason);
    setStatus('out');
    setProfile(null);
  }, [qc]);

  const logout = useCallback(() => {
    void authApi.logout().catch(() => {});
    leave(null);
  }, [leave]);

  const expire = useCallback(() => {
    void authApi.logout().catch(() => {});
    leave('Sua sessão terminou por falta de uso. Entre de novo.');
  }, [leave]);

  // Ao abrir a página: o cookie só existe enquanto o navegador não foi fechado.
  useEffect(() => {
    if (!session.exists() || session.token()) return;
    if (session.remaining() <= 0) return expire();
    let active = true;
    refreshSession()
      .then((token) => { if (active) { if (token) { session.touch(); setStatus('in'); } else leave('Sua sessão terminou. Entre de novo.'); } })
      .catch(() => { if (active) { setNotice('Não consegui falar com o servidor. Tente de novo em instantes.'); setStatus('out'); } });
    return () => { active = false; };
  }, [expire, leave]);

  // O servidor recusou a sessão durante o uso.
  useEffect(() => {
    const handler = () => { if (session.token()) leave('Sua sessão terminou. Entre de novo.'); };
    window.addEventListener('investia:logout', handler);
    return () => window.removeEventListener('investia:logout', handler);
  }, [leave]);

  // Sair em uma aba sai em todas; entrar em uma aba entra nas outras.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== session.KEY) return;
      if (!e.newValue && status === 'in') leave('Sua sessão foi encerrada em outra aba.');
      if (e.newValue && !e.oldValue && status === 'out') {
        void refreshSession().then((token) => { if (token) { setNotice(null); setStatus('in'); } }).catch(() => {});
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [status, leave]);

  return (
    <AuthContext.Provider value={{ status, notice, profile, loading, login, register, logout, expire, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
