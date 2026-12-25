export interface MonthRef { year: number; month: number }

const pad = (n: number) => String(n).padStart(2, '0');

export const currentMonth = (): MonthRef => {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
};

export const sameMonth = (a: MonthRef, b: MonthRef) => a.year === b.year && a.month === b.month;

export const shiftMonth = ({ year, month }: MonthRef, delta: number): MonthRef => {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
};

export const monthStart = ({ year, month }: MonthRef) => `${year}-${pad(month)}-01`;
export const monthEnd = ({ year, month }: MonthRef) => `${year}-${pad(month)}-${pad(new Date(year, month, 0).getDate())}`;

export const monthName = ({ year, month }: MonthRef) =>
  new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

/** "dez/26" */
export const monthShort = ({ year, month }: MonthRef) =>
  `${new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}/${pad(year % 100)}`;
