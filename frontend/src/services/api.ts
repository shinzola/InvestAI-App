import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { AccessToken } from '../types';
import { session } from './session';

const baseURL = import.meta.env.VITE_API_URL ?? '/api/v1';

export const api = axios.create({ baseURL, timeout: 20_000, withCredentials: true });

api.interceptors.request.use((config) => {
  const token = session.token();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string | null> | null = null;

/**
 * Renova o access token com o cookie da sessão. Devolve null quando a sessão acabou e
 * lança erro quando o servidor não respondeu, que não é motivo para desconectar ninguém.
 */
export function refreshSession(): Promise<string | null> {
  refreshing ??= requestRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function requestRefresh(): Promise<string | null> {
  const generation = session.generation();
  try {
    const { data } = await axios.post<AccessToken>(`${baseURL}/auth/refresh`, null, { withCredentials: true, timeout: 20_000 });
    if (generation !== session.generation()) return null;
    session.open(data);
    return data.accessToken;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    throw error;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const isAuthCall = original?.url?.includes('/auth/');
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      const token = await refreshSession();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
      window.dispatchEvent(new Event('investia:logout'));
    }
    return Promise.reject(error);
  },
);

interface ProblemDetail {
  title?: string;
  detail?: string;
  status?: number;
  /** Mensagem por campo, quando a validação do servidor recusa o formulário. */
  errors?: Record<string, string>;
}

export function problemDetailMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const problem = error.response?.data as ProblemDetail | undefined;
    const fields = Object.values(problem?.errors ?? {});
    if (fields.length) return [...new Set(fields)].slice(0, 3).join('. ');
    return problem?.detail ?? problem?.title ?? error.message;
  }
  return error instanceof Error ? error.message : 'Erro inesperado';
}
