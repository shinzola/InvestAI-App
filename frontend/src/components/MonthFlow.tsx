import type { PlanningSummary } from '../types';
import { brl } from './ui/Form';

/**
 * Para onde vai o dinheiro do mês: saldo anterior + entradas, dividido entre
 * pago, a pagar, reservado para metas e o saldo total.
 */
export function MonthFlow({ summary, showGoals = true }: { summary: PlanningSummary; showGoals?: boolean }) {
  const base = summary.accumulatedIncome;
  const free = summary.totalBalance;
  const parts = [
    { id: 'paid', label: 'Já pago', value: summary.paid, color: 'var(--c6)' },
    ...(summary.looseExpenses > 0 ? [{ id: 'loose', label: 'Gastos avulsos', value: summary.looseExpenses, color: 'var(--c5)' }] : []),
    { id: 'pending', label: 'A pagar', value: summary.pending, color: 'var(--c2)' },
    ...(summary.overdue > 0 ? [{ id: 'overdue', label: 'Em aberto de antes', value: summary.overdue, color: 'var(--c4)' }] : []),
    ...(showGoals || summary.reservedForGoals > 0
      ? [{ id: 'goals', label: 'Para metas', value: summary.reservedForGoals, color: 'var(--c3)' }]
      : []),
    { id: 'free', label: 'Saldo total', value: free, color: 'var(--coin)' },
  ];
  const visible = parts.filter((p) => p.value > 0);

  return (
    <div>
      <p className="text-muted">
        {base > 0 || visible.length > 0 ? (
          <>
            Você tem <strong className="num text-content">{brl(base)}</strong> este mês
            {summary.carryOver !== 0 && <> (<span className="num">{brl(summary.carryOver)}</span> vieram do mês anterior)</>}.
          </>
        ) : 'Registre uma entrada para ver como o mês se divide.'}
      </p>

      <div className="frame mt-3 flex h-10 gap-[2px] bg-card-2" role="img" aria-label={parts.map((p) => `${p.label}: ${brl(p.value)}`).join('; ')}>
        {visible.map((p) => (
          <span
            key={p.id}
            title={`${p.label}: ${brl(p.value)}`}
            className="min-w-1 hover:brightness-110"
            style={{ flex: `${p.value} 1 0`, background: p.color, boxShadow: 'inset 0 -6px 0 rgb(0 0 0 / 0.14), inset 0 4px 0 rgb(255 255 255 / 0.28)' }}
          />
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
        {parts.map((p) => (
          <div key={p.id}>
            <dt className="flex items-center gap-2 text-sm text-muted">
              <span className="h-3 w-3 shrink-0" style={{ background: p.color }} aria-hidden />{p.label}
            </dt>
            <dd className={`num font-semibold ${p.value < 0 ? 'text-danger' : ''}`}>{brl(p.value)}</dd>
          </div>
        ))}
      </dl>

      {free < 0 && (
        <p className="mt-4 tag-danger !whitespace-normal !py-1.5 !px-3">
          Faltam {brl(-free)} para cobrir tudo o que está planejado.
        </p>
      )}
    </div>
  );
}
