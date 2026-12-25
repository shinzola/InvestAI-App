import { api } from './api';
import type {
  Account, AllocationReport, Asset, Breakdown, Category, CreditCard, Darf, Dividend, EarningsSummary, Goal,
  HealthScore, Insight, MonthPoint, PlannedExpense, PlanningSummary, SavingsPlan, PlanId, PlanInfo, Position, Profile,
  Simulation, Summary, AccessToken, Transaction, TransactionPage,
} from '../types';

export const authApi = {
  login: (body: { email: string; password: string }) => api.post<AccessToken>('/auth/login', body),
  register: (body: Record<string, unknown>) => api.post('/auth/register', body),
  logout: () => api.post('/auth/logout'),
};

export const usersApi = {
  me: () => api.get<Profile>('/users/me'),
  updateProfile: (body: Record<string, unknown>) => api.put<Profile>('/users/me', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api.post('/users/me/password', body),
  acceptTerms: () => api.post<Profile>('/users/me/terms'),
  exportData: () => api.get('/users/me/export'),
  deleteAccount: (password: string) => api.delete('/users/me', { data: { password } }),
};

export const planApi = {
  current: () => api.get<PlanInfo>('/plan'),
  change: (body: { plan: PlanId; months?: number }) => api.put<PlanInfo>('/plan', body),
};

export const accountsApi = {
  list: () => api.get<Account[]>('/accounts'),
  create: (body: Record<string, unknown>) => api.post<Account>('/accounts', body),
  update: (id: string, body: Record<string, unknown>) => api.put<Account>(`/accounts/${id}`, body),
  configureCard: (body: Record<string, unknown>) => api.post<CreditCard>('/accounts/credit-card', body),
  cards: () => api.get<CreditCard[]>('/accounts/credit-card'),
};

export const categoriesApi = {
  list: () => api.get<Category[]>('/categories'),
  create: (body: Record<string, unknown>) => api.post<Category>('/categories', body),
};

export const transactionsApi = {
  list: (page = 0, size = 20) =>
    api.get<TransactionPage>('/transactions', { params: { page, size } }),
  period: (start: string, end: string) =>
    api.get<Transaction[]>('/transactions/period', { params: { start, end } }),
  create: (body: Record<string, unknown>) => api.post<Transaction>('/transactions', body),
  remove: (id: string) => api.delete(`/transactions/${id}`),
};

export const planningApi = {
  list: (year: number, month: number) =>
    api.get<PlannedExpense[]>('/planning', { params: { year, month } }),
  summary: (year: number, month: number) =>
    api.get<PlanningSummary>('/planning/summary', { params: { year, month } }),
  period: (start: string, end: string) =>
    api.get<PlannedExpense[]>('/planning/period', { params: { start, end } }),
  monthly: (year: number, month: number, months: number) =>
    api.get<MonthPoint[]>('/planning/monthly', { params: { year, month, months } }),
  savings: (year: number, month: number) =>
    api.get<SavingsPlan>('/planning/savings', { params: { year, month } }),
  create: (body: Record<string, unknown>) => api.post<PlannedExpense[]>('/planning', body),
  update: (id: string, body: Record<string, unknown>) => api.put<PlannedExpense>(`/planning/${id}`, body),
  togglePaid: (id: string) => api.patch<PlannedExpense>(`/planning/${id}/paid`),
  remove: (id: string) => api.delete(`/planning/${id}`),
};

export const portfolioApi = {
  assets: () => api.get<Asset[]>('/portfolio/assets'),
  createAsset: (body: Record<string, unknown>) => api.post<Asset>('/portfolio/assets', body),
  searchAssets: (query: string, type: 'ACAO' | 'FII') =>
    api.get<{ ticker: string; name: string; type: 'ACAO' | 'FII'; subType: string; price: number | null; source: string }[]>(
      '/portfolio/assets/search', { params: { query, type } },
    ),
  positions: () => api.get<Position[]>('/portfolio/positions'),
  dividendHistory: (ticker: string, type: 'ACAO' | 'FII') =>
    api.get<{
      ticker: string; type: 'ACAO' | 'FII'; lastPaymentDate: string; lastPaymentPerUnit: number;
      payments: { paymentDate: string; perUnit: number }[]; last12mPerUnit: number; price: number | null;
    }>('/portfolio/dividend-history', { params: { ticker, type } }),
  dividendEstimate: () => api.get<{
    estimatedMonthlyTotal: number;
    basis: string;
    isEstimate: boolean;
    positions: {
      assetId: string;
      ticker: string;
      name: string;
      type: 'ACAO' | 'FII';
      quantity: number;
      lastPaymentDate: string | null;
      lastPaymentPerUnit: number | null;
      estimatedMonthly: number | null;
      source: string | null;
    }[];
  }>('/portfolio/dividend-estimate'),
  operations: () => api.get('/portfolio/operations'),
  createOperation: (body: Record<string, unknown>) => api.post('/portfolio/operations', body),
  currentQuote: (ticker: string) => api.get<{ ticker: string; price: number; updatedAt: string; source: string }>('/portfolio/quote', { params: { ticker } }),
  registerQuote: (assetId: string, body: Record<string, unknown>) => api.post(`/portfolio/assets/${assetId}/quotes`, body),
  positionsPdf: (type: 'ALL' | 'ACAO' | 'FII') => api.get<Blob>('/portfolio/positions/report', {
    params: { type }, responseType: 'blob', timeout: 60_000,
  }),
  allocation: () => api.get<AllocationReport>('/analytics/allocation'),
};

export const earningsApi = {
  list: () => api.get<Dividend[]>('/earnings'),
  create: (body: Record<string, unknown>) => api.post<Dividend>('/earnings', body),
  summary: () => api.get<EarningsSummary>('/earnings/summary'),
  monthly: () => api.get<{ month: string; net: number; gross: number }[]>('/earnings/monthly'),
};

export const goalsApi = {
  list: () => api.get<Goal[]>('/goals'),
  create: (body: Record<string, unknown>) => api.post<Goal>('/goals', body),
  update: (id: string, body: Record<string, unknown>) => api.put<Goal>(`/goals/${id}`, body),
  remove: (id: string) => api.delete(`/goals/${id}`),
  reset: (id: string) => api.post<Goal>(`/goals/${id}/reset`),
  contribute: (id: string, body: { amount: string; date: string; note?: string }) =>
    api.post(`/goals/${id}/contributions`, body),
  simulate: (body: Record<string, unknown>) => api.post<Simulation>('/goals/simulate', body),
};

export const reportsApi = {
  expenses: (year: number, month: number, format: 'csv' | 'pdf') =>
    api.get<Blob>('/reports/expenses', {
      params: { year, month, format },
      responseType: 'blob',
      timeout: 60_000,
    }),
};

export const analyticsApi = {
  summary: (year: number, month: number) => api.get<Summary>('/analytics/summary', { params: { year, month } }),
  breakdown: (year: number, month: number) => api.get<Breakdown>('/analytics/breakdown', { params: { year, month } }),
  health: (year: number, month: number) => api.get<HealthScore>('/analytics/health', { params: { year, month } }),
};

export const taxApi = {
  darf: (year: number, month: number) => api.get<Darf>('/tax/darf', { params: { year, month } }),
};

export const aiApi = {
  insights: () => api.get<Insight[]>('/ai/insights'),
  ask: (question: string) => api.post<{ answer: string }>('/ai/ask', { question }),
};

export interface ChatAction {
  tool: string;
  summary: string;
  data: Record<string, unknown>;
}

export interface ChatEntry {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  actions: ChatAction[];
  createdAt: string;
}

export interface ChatReply {
  answer: string;
  actions: ChatAction[];
  usedLlm: boolean;
}

export interface InvoiceImport {
  fileName: string;
  extracted: number;
  created: number;
  skipped: number;
  items: { id: string; description: string; amount: number; dueDate: string }[];
  preview: string;
}

export const chatApi = {
  send: (message: string) => api.post<ChatReply>('/ai/chat', { message }, { timeout: 120_000 }),
  history: () => api.get<ChatEntry[]>('/ai/chat/history'),
  clear: () => api.delete('/ai/chat/history'),
  importInvoice: (file: File, cardAccountId?: string, year?: number, month?: number) => {
    const form = new FormData();
    form.append('file', file);
    if (cardAccountId) form.append('cardAccountId', cardAccountId);
    if (year) form.append('year', String(year));
    if (month) form.append('month', String(month));
    return api.post<InvoiceImport>('/ai/chat/invoice', form);
  },
};

export interface AiUsageView {
  usedTokens: number;
  quotaTokens: number;
  remainingTokens: number;
  usedPct: number;
  period: string;
}

export interface AiSettings {
  baseUrl: string;
  model: string;
  configured: boolean;
  source: 'platform';
  models: string[];
  usage: AiUsageView;
}

export interface AiTestResult {
  ok: boolean;
  message: string;
  sample: string | null;
}

export interface AiPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  hint: string;
}

export interface AiModels {
  baseUrl: string;
  model: string;
  models: string[];
  discovered: boolean;
}

export const aiSettingsApi = {
  get: () => api.get<AiSettings>('/ai/settings'),
  save: (payload: { model: string }) => api.put<AiSettings>('/ai/settings', payload),
  clear: () => api.delete('/ai/settings'),
  test: () => api.post<AiTestResult>('/ai/settings/test'),
  models: () => api.get<AiModels>('/ai/settings/models'),
  presets: () => api.get<AiPreset[]>('/ai/settings/presets'),
  usage: () => api.get<AiUsageView>('/ai/settings/usage'),
};
