import { clsx } from 'clsx';
import type { PlanningSummary } from '../../types';
import { brl } from '../ui/Form';

/** Do saldo anterior ao saldo total: cada linha começa onde a anterior parou. */
export function BalanceBridge({ summary: s }: { summary: PlanningSummary }) {
  const steps = [
    { label: 'Saldo anterior', value: s.carryOver, always: true },
    { label: 'Entradas', value: s.monthIncome, always: true },
    { label: 'Gastos fixos', value: -s.totalFixed },
    { label: 'Gastos individuais', value: -s.totalVariable },
    { label: 'Cartão de crédito', value: -s.totalCreditCard },
    { label: 'Gastos avulsos', value: -s.looseExpenses },
    { label: 'Em aberto de antes', value: -s.overdue },
    { label: 'Reserva das metas', value: -s.reservedForGoals },
  ].filter((x) => x.always || x.value !== 0);

  let running = 0;
  const bars = steps.map((x) => {
    const from = running;
    running += x.value;
    return { ...x, from, to: running };
  });
  const min = Math.min(0, ...bars.map((b) => b.to));
  const span = Math.max(0, ...bars.map((b) => b.to)) - min || 1;
  const box = (from: number, to: number) => ({
    left: `${((Math.min(from, to) - min) / span) * 100}%`,
    width: `${(Math.abs(to - from) / span) * 100}%`,
  });

  const row = (label: string, value: number, from: number, to: number, color: string, total = false) => (
    <li key={label} className={clsx('grid grid-cols-[1fr_auto] sm:grid-cols-[10rem_minmax(0,1fr)_7.5rem] items-center gap-x-3 px-1 py-1 hover:bg-card-2', total && 'border-t-2 border-line mt-1 pt-2 font-semibold')}>
      <span className={clsx('text-sm', !total && 'text-muted')}>{label}</span>
      <span className="relative h-4 max-sm:order-last max-sm:col-span-2" aria-hidden>
        <span className="absolute inset-y-0 w-px bg-line-strong" style={{ left: `${(-min / span) * 100}%` }} />
        <span className="absolute inset-y-0" style={{ ...box(from, to), minWidth: value ? 2 : 0, background: color }} />
      </span>
      <span className={clsx('num text-right text-sm', total && value < 0 && 'text-danger')}>{!total && value > 0 && label !== 'Saldo anterior' && '+'}{brl(value)}</span>
    </li>
  );

  return (
    <ul aria-label="Como o saldo total é calculado">
      {bars.map((b) => row(b.label, b.value, b.from, b.to, b.value < 0 ? 'var(--c2)' : 'var(--c1)'))}
      {row('Saldo total', s.totalBalance, 0, s.totalBalance, s.totalBalance < 0 ? 'var(--danger)' : 'var(--c5)', true)}
    </ul>
  );
}
