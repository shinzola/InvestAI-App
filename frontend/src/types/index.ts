export interface TransactionPage {
  content: Transaction[];
  page: number;
  size: number;
  totalElements: number;
}

export interface AccessToken {
  accessToken: string;
  expiresInMinutes: number;
  /** Tempo sem uso até a sessão terminar. */
  idleMinutes: number;
}

export type InvestorProfile = 'CONSERVADOR' | 'MODERADO' | 'ARROJADO';

/** BASIC: só controle de gastos. ADVANCED: divide gastos e investe as sobras. */
export type ExperienceLevel = 'BASIC' | 'ADVANCED';

export type PlanId = 'FREE' | 'PRO' | 'PRO_ANNUAL';

export interface PlanFeature {
  id: string;
  label: string;
  included: boolean;
}

export interface PlanInfo {
  plan: PlanId;
  label: string;
  paid: boolean;
  expiresAt?: string | null;
  maxAccounts: number;
  maxGoals: number;
  monthlyAiTokens: number;
  pdfReports: boolean;
  invoiceImport: boolean;
  cloudAi: boolean;
  accountsUsed: number;
  goalsUsed: number;
  /** O operador liberou o Pro sem pagamento (uso próprio e testes). */
  manualActivation: boolean;
  features: PlanFeature[];
}

export interface Profile {
  email: string;
  fullName: string;
  investorProfile: InvestorProfile;
  experienceLevel?: ExperienceLevel;
  plan?: PlanId;
  baseCurrency: string;
  timezone: string;
  desiredMonthlyIncome?: number;
  phone?: string;
  birthDate?: string;
  country?: string;
  marketingOptIn?: boolean;
  /** Falta aceitar a versão atual dos termos. */
  termsPending?: boolean;
}

export interface Account {
  id: string;
  name: string;
  type: string;
  institution?: string | null;
  initialBalance: number;
  balance: number;
  color?: string | null;
  archived: boolean;
  card?: CreditCard | null;
}

export interface Category {
  id: string;
  name: string;
  kind: 'INCOME' | 'EXPENSE';
  parentId?: string | null;
  color?: string | null;
  icon?: string | null;
}

export interface Transaction {
  id: string;
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  accountId: string;
  destinationAccountId?: string | null;
  categoryId?: string | null;
  subcategoryId?: string | null;
  amount: number;
  date: string;
  description: string;
  notes?: string | null;
  tags: string[];
  status: string;
  source: string;
  incomeKind?: string | null;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
}

export interface BudgetItem {
  categoryId: string;
  categoryName: string;
  limitAmount: number;
  spent: number;
  remaining: number;
  spentPct: number;
  alertThresholdPct: number;
  level: string;
  atypical: boolean;
}

export interface Budget {
  month: string;
  totalLimit: number;
  totalSpent: number;
  totalSpentPct: number;
  items: BudgetItem[];
  previousMonthSpent: number;
  monthOverMonthPct: number;
}

export interface Asset {
  id: string;
  ticker: string;
  name: string;
  type: string;
  sector?: string | null;
}

export interface Position {
  assetId: string;
  ticker: string;
  name: string;
  type: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  marketValue: number;
  invested: number;
  unrealizedResult: number;
  unrealizedPct: number;
  realizedResult: number;
}

export interface AllocationRow {
  assetClass: string;
  targetPct: number;
  currentValue: number;
  currentPct: number;
  deviationPct: number;
}

export interface TargetDifference {
  assetClass: string;
  side: 'ACIMA' | 'ABAIXO';
  amount: number;
}

/** Só traz linhas para as classes que têm alvo definido. */
export interface AllocationReport {
  portfolioValue: number;
  rows: AllocationRow[];
  differences: TargetDifference[];
}

export interface Dividend {
  id: string;
  assetId: string;
  ticker: string;
  type: string;
  amount: number;
  withholdingTax: number;
  netAmount: number;
  date: string;
}

export interface EarningsSummary {
  totalLast12m: number;
  averageLast12m: number;
  projectionNext12m: number;
  desiredMonthlyIncome: number;
  missingForDesiredIncome: number;
  coveragePct: number;
}

export interface Goal {
  id: string;
  name: string;
  kind: string;
  targetAmount: number;
  targetDate?: string | null;
  monthlyContribution: number;
  status: string;
  saved: number;
  progressPct: number;
  requiredMonthlyContribution: number;
}

export interface SimulationPoint {
  month: number;
  balance: number;
  invested: number;
  realBalance: number;
}

export interface Simulation {
  finalBalance: number;
  totalInvested: number;
  totalInterest: number;
  finalRealBalance: number;
  series: SimulationPoint[];
}

export interface Summary {
  income: number;
  expense: number;
  balance: number;
  expenseChangePct: number;
  incomeChangePct: number;
  cashBalance: number;
  portfolioValue: number;
  netWorth: number;
}

export interface GoalSlice {
  id: string;
  name: string;
  saved: number;
  targetAmount: number;
  progressPct: number;
  contributedThisMonth: number;
}

export interface PortfolioSlice {
  label: string;
  value: number;
  pct: number;
}

export interface PlanningSlice {
  fixed: number;
  variable: number;
  creditCard: number;
  total: number;
  paid: number;
  pending: number;
  count: number;
  paidCount: number;
}

export interface Breakdown {
  goals: GoalSlice[];
  goalsSaved: number;
  goalsContributedThisMonth: number;
  portfolio: PortfolioSlice[];
  portfolioValue: number;
  planning: PlanningSlice;
}

export interface HealthScore {
  score: number;
  classification: string;
  breakdown: Record<string, number>;
  savingsRatePct: number;
  reserveMonthsPct: number;
  maxConcentrationPct: number;
}

export interface DarfItem {
  kind: string;
  darfCode: string;
  description: string;
  taxableAmount: number;
  taxAmount: number;
  status: string;
}

export interface Darf {
  month: string;
  totalTaxDue: number;
  items: DarfItem[];
}

export interface Insight {
  kind: string;
  answer: string;
  createdAt: string;
}

export interface PlannedExpense {
  id: string;
  description: string;
  amount: number;
  categoryId?: string | null;
  dueDate: string;
  kind: 'FIXED' | 'VARIABLE' | 'CREDIT_CARD';
  status: 'PLANNED' | 'PAID';
  notes?: string | null;
  cardAccountId?: string | null;
  invoiceClosingDate?: string | null;
  invoiceDueDate?: string | null;
  goalId?: string | null;
  seriesId?: string | null;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
}

/** Dica de economia; saving é nulo quando não há valor estimável. */
export interface SavingsTip {
  id: string;
  tone: 'URGENT' | 'CUT' | 'INFO';
  title: string;
  detail: string;
  steps: string[];
  saving: number | null;
  recurring: boolean;
  basis: string | null;
  expenseIds: string[];
}

export interface SavingsPlan {
  tips: SavingsTip[];
  monthSaving: number;
  onceSaving: number;
  yearSaving: number;
}

export interface PlanningSummary {
  totalFixed: number;
  totalVariable: number;
  totalCreditCard: number;
  total: number;
  paid: number;
  pending: number;
  count: number;
  paidCount: number;
  monthIncome: number;
  carryOver: number;
  accumulatedIncome: number;
  afterDebts: number;
  reservedForGoals: number;
  availableToContribute: number;
  /** Gastos lançados fora do planejamento (pelo assistente, por exemplo). */
  looseExpenses: number;
  /** Contas de meses anteriores ainda sem pagamento. */
  overdue: number;
  /** Saldo depois de todo o planejamento do mês. */
  totalBalance: number;
}

export interface MonthPoint {
  year: number;
  month: number;
  income: number;
  expense: number;
  totalBalance: number;
}

export interface CreditCard {
  id: string;
  accountId: string;
  brand?: string | null;
  closingDay: number;
  dueDay: number;
  limitTotal: number;
  limitUsed: number;
  limitAvailable: number;
}
