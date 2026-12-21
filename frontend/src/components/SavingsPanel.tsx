import { useState } from 'react';
import { Check, ChevronDown, Pencil } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';
import { coinPop } from '../lib/coinPop';
import type { PlannedExpense, SavingsPlan, SavingsTip } from '../types';
import { Card } from './ui/Card';
import { brl, Money } from './ui/Form';
import { Icon } from './pixel/Sprite';

const readChosen = (key: string): string[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
};

/**
 * Dicas de economia do mês. Marcar uma dica é um compromisso do usuário: fica
 * guardado neste navegador e não altera nenhum gasto. Use key por pessoa e mês.
 */
export function SavingsPanel({ plan, owner, month, items, onEdit }: {
  plan: SavingsPlan;
  owner: string;
  month: string;
  items: PlannedExpense[];
  onEdit: (item: PlannedExpense) => void;
}) {
  const key = `investia:economia:${owner}:${month}`;
  const [chosen, setChosen] = useState(() => readChosen(key));
  const [open, setOpen] = useState<string | null>(plan.tips[0]?.id ?? null);

  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];
    setChosen(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* sem armazenamento, vale só nesta visita */ }
  };

  const picked = plan.tips.filter((t) => chosen.includes(t.id) && t.saving !== null);
  const sum = (tips: SavingsTip[], recurring: boolean) =>
    tips.filter((t) => t.recurring === recurring).reduce((acc, t) => acc + (t.saving ?? 0), 0);
  const any = picked.length > 0;
  const monthly = any ? sum(picked, true) : plan.monthSaving;
  const once = any ? sum(picked, false) : plan.onceSaving;
  const year = monthly * 12 + once;

  return (
    <Card title="Onde economizar">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start">
        <ul className="min-w-0 border-t-2 border-line">
          {plan.tips.map((tip) => {
            const expanded = open === tip.id;
            const done = chosen.includes(tip.id);
            const editable = items.filter((i) => tip.expenseIds.includes(i.id) && i.status !== 'PAID');
            return (
              <li key={tip.id} className="border-b border-line">
                <div className="flex items-start gap-3 py-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`Vou fazer: ${tip.title}`}
                    title={done ? 'Desmarcar' : 'Vou fazer'}
                    className="check"
                    onClick={(e) => { if (!done) coinPop(e.currentTarget); toggle(tip.id); }}
                  >
                    <Check width={20} height={20} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="flex flex-1 min-w-0 items-start gap-3 text-left"
                    aria-expanded={expanded}
                    aria-controls={`dica-${tip.id}`}
                    onClick={() => setOpen(expanded ? null : tip.id)}
                  >
                    <span className="flex-1 min-w-0">
                      <span className={clsx('block font-semibold leading-snug', tip.tone === 'URGENT' && 'text-danger')}>{tip.title}</span>
                      <span className="block text-sm text-muted break-words">{tip.detail}</span>
                    </span>
                    {tip.saving !== null && (
                      <span className="shrink-0 text-right">
                        <Money value={tip.saving} className="block font-semibold text-success" />
                        <span className="block text-sm text-muted">{tip.recurring ? 'por mês' : 'uma vez'}</span>
                      </span>
                    )}
                    <ChevronDown width={20} height={20} aria-hidden className={clsx('shrink-0 mt-0.5', expanded && 'rotate-180')} />
                  </button>
                </div>
                <div id={`dica-${tip.id}`} hidden={!expanded} className="pb-4 sm:pl-10">
                  <ol className="list-decimal pl-5 space-y-1.5 max-w-prose">
                    {tip.steps.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                  {tip.basis && <p className="text-sm text-muted mt-3">{tip.basis}</p>}
                  {editable.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {editable.slice(0, 4).map((item) => (
                        <button key={item.id} type="button" className="btn max-w-full" onClick={() => onEdit(item)}>
                          <Pencil width={20} height={20} aria-hidden /> <span className="truncate">Ajustar {item.description}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="panel lg:sticky lg:top-24" aria-live="polite">
          {year > 0 ? (
            <>
              <div className="flex items-center gap-3">
                <Icon name="chest" size={48} />
                <div className="min-w-0">
                  <p className="text-sm text-muted">{any ? 'Com o que você marcou' : 'Se seguir todas as dicas'}</p>
                  <p className="figure text-success text-[2rem] leading-tight">{brl(monthly > 0 ? monthly : once)}</p>
                  <p className="text-sm text-muted">{monthly > 0 ? 'a menos por mês' : 'a menos, uma vez'}</p>
                </div>
              </div>
              {monthly > 0 && (
                <p className="mt-3">
                  Mantendo por 12 meses, são <strong className="num">{brl(year)}</strong>
                  {once > 0 && <>, incluindo <span className="num">{brl(once)}</span> que você economiza só uma vez</>}.
                </p>
              )}
              <p className="text-sm text-muted mt-3">
                {any ? 'Economia só vira dinheiro quando sai da conta: separe o valor em uma meta.' : 'Marque o que você topa fazer para ver a sua conta. São estimativas.'}
              </p>
              {any && <Link to="/app/goals" className="btn-primary mt-3">Guardar em uma meta</Link>}
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Icon name="chest" size={48} />
              <p>Nenhum corte com valor calculado neste mês. As dicas ao lado ajudam a manter assim.</p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
