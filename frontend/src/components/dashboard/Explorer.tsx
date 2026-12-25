import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { categoriesApi, planningApi, transactionsApi } from '../../services/endpoints';
import { problemDetailMessage } from '../../services/api';
import { monthEnd, monthName, monthShort, monthStart, shiftMonth, type MonthRef } from '../../lib/month';
import { incomeKindLabel, PLANNING_KIND_LABELS } from '../../lib/labels';
import { formatDate, todayInput } from '../../utils/format';
import { Card, EmptyState, ErrorState, Figures, SkeletonRows } from '../ui/Card';
import { brl, ConfirmButton, Field, Input, Money, Segments, Select } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { ChartFrame, GroupedBars } from './ChartFrame';
import type { ChartRow } from './Charts';

type Kind = 'INCOME' | 'FIXED' | 'VARIABLE' | 'CREDIT_CARD' | 'LOOSE';
type Period = 'month' | 'quarter' | 'year' | 'custom';
interface Entry {
  id: string; date: string; description: string; detail: string; kind: Kind;
  categoryId: string | null; amount: number; settled: boolean;
}

const KINDS: { value: Kind; label: string }[] = [
  { value: 'INCOME', label: 'Entradas' },
  { value: 'FIXED', label: 'Gastos fixos' },
  { value: 'VARIABLE', label: 'Gastos individuais' },
  { value: 'CREDIT_CARD', label: 'Cartão de crédito' },
  { value: 'LOOSE', label: 'Gastos avulsos' },
];
const SERIES = [
  { key: 'income', label: 'Entradas', color: 'var(--c1)' },
  { key: 'expense', label: 'Gastos', color: 'var(--c2)' },
];
const NO_CATEGORY = 'none';
const PAGE = 10;
const EMPTY = { kind: 'ALL', status: 'ALL', category: 'ALL', text: '' };
const normalize = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const add = (list: Entry[]) => list.reduce((acc, e) => acc + e.amount, 0);

/** Consulta de entradas e gastos: os filtros valem para os totais, os gráficos e a lista. */
export function Explorer({ cursor }: { cursor: MonthRef }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [period, setPeriod] = useState<Period>('month');
  const [custom, setCustom] = useState({ from: monthStart(cursor), to: monthEnd(cursor) });
  const [filters, setFilters] = useState(EMPTY);
  const [limit, setLimit] = useState(PAGE);

  const back = period === 'quarter' ? 2 : period === 'year' ? 11 : 0;
  const start = period === 'custom' ? custom.from : monthStart(shiftMonth(cursor, -back));
  const end = period === 'custom' ? custom.to : monthEnd(cursor);
  const ordered = Boolean(start && end && start <= end);
  const tooLong = ordered && Date.parse(end) - Date.parse(start) > 365 * 86_400_000;
  const valid = ordered && !tooLong;

  const query = useQuery({
    queryKey: ['explorer', start, end],
    enabled: valid,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Entry[]> => {
      const [planned, transactions] = await Promise.all([planningApi.period(start, end), transactionsApi.period(start, end)]);
      return [
        ...planned.data.map((p): Entry => ({
          id: p.id, date: p.dueDate, description: p.description, kind: p.kind,
          detail: p.goalId ? 'Meta' : PLANNING_KIND_LABELS[p.kind],
          categoryId: p.categoryId ?? null, amount: p.amount, settled: p.status === 'PAID',
        })),
        ...transactions.data.filter((t) => t.type !== 'TRANSFER').map((t): Entry => ({
          id: t.id, date: t.date, description: t.description,
          kind: t.type === 'INCOME' ? 'INCOME' : 'LOOSE',
          detail: t.type === 'INCOME' ? incomeKindLabel(t.incomeKind) : 'Gasto avulso',
          categoryId: t.categoryId ?? null, amount: t.amount, settled: true,
        })),
      ].sort((a, b) => b.date.localeCompare(a.date));
    },
  });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoriesApi.list().then((r) => r.data) });
  const remove = useMutation({
    mutationFn: (id: string) => transactionsApi.remove(id),
    onSuccess: () => { notify('success', 'Gasto removido'); void qc.invalidateQueries(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const all = useMemo(() => query.data ?? [], [query.data]);
  const categoryName = (id: string | null) => categories.data?.find((c) => c.id === id)?.name ?? 'Sem categoria';
  const used = useMemo(() => new Set(all.map((e) => e.categoryId)), [all]);

  const set = (patch: Partial<typeof EMPTY>) => { setFilters((f) => ({ ...f, ...patch })); setLimit(PAGE); };
  const filtering = filters.kind !== 'ALL' || filters.status !== 'ALL' || filters.category !== 'ALL' || filters.text !== '';

  const text = normalize(filters.text.trim());
  const beforeCategory = all.filter((e) =>
    (filters.kind === 'ALL' || (filters.kind === 'EXPENSE' ? e.kind !== 'INCOME' : e.kind === filters.kind))
    && (filters.status === 'ALL' || (filters.status === 'SETTLED') === e.settled)
    && (!text || normalize(`${e.description} ${categoryName(e.categoryId)}`).includes(text)));
  const rows = beforeCategory.filter((e) => filters.category === 'ALL' || (e.categoryId ?? NO_CATEGORY) === filters.category);
  const income = add(rows.filter((e) => e.kind === 'INCOME'));
  const expenses = rows.filter((e) => e.kind !== 'INCOME');
  const expense = add(expenses);

  // com filtro, só aparece o total do que a consulta encontrou
  const showIncome = !filtering || income > 0;
  const showExpense = !filtering || expense > 0;

  // a categoria escolhida fica destacada entre as outras, em vez de sobrar sozinha
  const onlyIncome = filters.kind === 'INCOME';
  const byCategory = new Map<string, number>();
  beforeCategory.filter((e) => onlyIncome || e.kind !== 'INCOME')
    .forEach((e) => byCategory.set(e.categoryId ?? NO_CATEGORY, (byCategory.get(e.categoryId ?? NO_CATEGORY) ?? 0) + e.amount));
  const ranked = [...byCategory].sort((a, b) => b[1] - a[1]);
  const top = ranked.filter(([id], i) => i < 7 || id === filters.category);
  const rest = ranked.filter((x) => !top.includes(x)).reduce((acc, [, v]) => acc + v, 0);
  const biggest = Math.max(ranked[0]?.[1] ?? 0, rest) || 1;

  const timeline = useMemo<ChartRow[]>(() => {
    if (!valid) return [];
    const daily = (Date.parse(end) - Date.parse(start)) / 86_400_000 <= 31;
    const slots = new Map<string, ChartRow>();
    const [y, m, d] = start.split('-').map(Number);
    for (let i = 0; i < 400; i++) {
      const at = daily ? new Date(y, m - 1, d + i) : new Date(y, m - 1 + i, 1);
      const ref = { year: at.getFullYear(), month: at.getMonth() + 1 };
      const day = `${monthStart(ref).slice(0, 8)}${String(at.getDate()).padStart(2, '0')}`;
      if (day > end) break;
      slots.set(daily ? day : day.slice(0, 7), {
        label: daily ? String(at.getDate()) : monthShort(ref), title: daily ? formatDate(day) : monthName(ref), income: 0, expense: 0,
      });
    }
    rows.forEach((e) => {
      const slot = slots.get(daily ? e.date : e.date.slice(0, 7));
      const key = e.kind === 'INCOME' ? 'income' : 'expense';
      if (slot) slot[key] = Number(slot[key]) + e.amount;
    });
    return [...slots.values()];
  }, [all, filters, categories.data, start, end, valid]);

  const series = SERIES.filter((s) => (s.key === 'income' ? showIncome : showExpense));

  return (
    <section className="space-y-5" aria-labelledby="consulta">
      <h2 id="consulta" className="display text-3xl pt-3">Consultar movimentações</h2>

      <div className="panel !p-4 space-y-4" role="search" aria-label="Filtros">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Segments
            label="Período"
            value={period}
            onChange={(p) => { if (p === 'custom') setCustom({ from: start, to: end }); setPeriod(p); setLimit(PAGE); }}
            options={[
              { value: 'month', label: <span className="first-letter:uppercase">{monthShort(cursor)}</span> },
              { value: 'quarter', label: '3 meses' }, { value: 'year', label: '12 meses' }, { value: 'custom', label: 'Período' },
            ]}
          />
          {period === 'custom' && (
            <div className="flex flex-wrap gap-3">
              <Field label="De"><Input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></Field>
              <Field label="Até"><Input type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></Field>
            </div>
          )}
        </div>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.4fr_auto] items-end">
          <Field label="Tipo">
            <Select value={filters.kind} onChange={(e) => set({ kind: e.target.value })}>
              <option value="ALL">Tudo</option>
              <option value="EXPENSE">Todos os gastos</option>
              {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </Field>
          <Field label="Situação">
            <Select value={filters.status} onChange={(e) => set({ status: e.target.value })}>
              <option value="ALL">Todas</option>
              <option value="PENDING">A pagar</option>
              <option value="SETTLED">Pago ou recebido</option>
            </Select>
          </Field>
          <Field label="Categoria">
            <Select value={filters.category} onChange={(e) => set({ category: e.target.value })}>
              <option value="ALL">Todas</option>
              {categories.data?.filter((c) => used.has(c.id) || c.id === filters.category).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value={NO_CATEGORY}>Sem categoria</option>
            </Select>
          </Field>
          <Field label="Buscar"><Input type="search" placeholder="Descrição ou categoria" value={filters.text} onChange={(e) => set({ text: e.target.value })} /></Field>
          <button type="button" className="btn max-lg:col-span-2" disabled={!filtering} onClick={() => { setFilters(EMPTY); setLimit(PAGE); }}>Limpar filtros</button>
        </div>
      </div>

      {!valid ? <Card><EmptyState icon="calendar" title="Confira as datas" subtitle={tooLong ? 'Consulte no máximo 12 meses por vez.' : 'A data final deve ser igual ou posterior à inicial.'} /></Card>
        : query.isError ? <Card><ErrorState onRetry={() => void query.refetch()} /></Card>
        : query.isLoading ? <Card><SkeletonRows rows={6} /></Card> : (
          <div className={clsx('space-y-5', query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            <Figures items={[
              ...(showIncome ? [{ label: 'Entradas', value: brl(income) }] : []),
              ...(showExpense ? [{ label: 'Gastos', value: brl(expense), hint: `${brl(add(expenses.filter((e) => !e.settled)))} a pagar` }] : []),
              ...(showIncome && showExpense ? [{ label: 'Diferença', value: brl(income - expense), tone: income - expense < 0 ? 'negative' as const : undefined }] : []),
              { label: 'Lançamentos', value: String(rows.length) },
            ]} />

            {rows.length === 0 ? (
              <Card><EmptyState icon="folder" title="Nada encontrado" subtitle={filtering ? 'Mude ou limpe os filtros para ver mais lançamentos.' : 'Não há entradas nem gastos neste período.'} /></Card>
            ) : (
              <>
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card title={onlyIncome ? 'Entradas por categoria' : 'Gastos por categoria'}>
                    {ranked.length === 0 ? <p className="text-muted">Nenhum gasto nesta consulta.</p> : (
                      <ul className="space-y-1">
                        {top.map(([id, value]) => (
                          <li key={id}>
                            <button
                              type="button"
                              className="w-full text-left px-2 py-1.5 hover:bg-card-2 aria-pressed:bg-accent-soft"
                              aria-pressed={filters.category === id}
                              title="Filtrar por esta categoria"
                              onClick={() => set({ category: filters.category === id ? 'ALL' : id })}
                            >
                              <CategoryBar label={id === NO_CATEGORY ? 'Sem categoria' : categoryName(id)} value={value} pct={(value / biggest) * 100} color={onlyIncome ? 'var(--c1)' : 'var(--c2)'} dim={filters.category !== 'ALL' && filters.category !== id} />
                            </button>
                          </li>
                        ))}
                        {rest > 0 && <li className="px-2 py-1.5"><CategoryBar label="Outras" value={rest} pct={(rest / biggest) * 100} color="var(--c6)" dim={filters.category !== 'ALL'} /></li>}
                      </ul>
                    )}
                  </Card>
                  <Card title="Ao longo do período">
                    <ChartFrame label="movimentações ao longo do período" column="Data" data={timeline} series={series}>
                      <GroupedBars data={timeline} series={series} />
                    </ChartFrame>
                  </Card>
                </div>

                <Card title="Lançamentos">
                  <table className="table">
                    <thead>
                      <tr>
                        <th className="max-sm:hidden">Data</th><th>Descrição</th><th className="max-lg:hidden">Categoria</th>
                        <th className="max-sm:hidden">Situação</th><th className="right">Valor</th><th><span className="sr-only">Ações</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, limit).map((e) => {
                        const late = !e.settled && e.date < todayInput();
                        const situation = e.kind === 'INCOME' ? 'Recebido' : e.settled ? 'Pago' : late ? 'Atrasado' : 'A pagar';
                        return (
                          <tr key={`${e.kind}-${e.id}`}>
                            <td className="max-sm:hidden">{formatDate(e.date)}</td>
                            <td>
                              <span className="font-semibold break-words">{e.description}</span>
                              <span className="block text-sm text-muted">{e.detail}<span className="sm:hidden">, {formatDate(e.date)}, {situation.toLowerCase()}</span></span>
                            </td>
                            <td className="max-lg:hidden">{categoryName(e.categoryId)}</td>
                            <td className="max-sm:hidden"><span className={e.settled ? 'tag-success' : late ? 'tag-danger' : 'tag-warning'}>{situation}</span></td>
                            <td className="right"><Money value={e.kind === 'INCOME' ? e.amount : -e.amount} className="!text-content font-semibold" /></td>
                            <td className="right">
                              {e.kind === 'LOOSE'
                                ? <ConfirmButton label={`Remover ${e.description}`} disabled={remove.isPending} onConfirm={() => remove.mutate(e.id)}><Trash width={20} height={20} aria-hidden /></ConfirmButton>
                                : <Link to={e.kind === 'INCOME' ? '/app/transactions' : '/app/planning'} className="link text-sm" aria-label={`Abrir ${e.description}`}>Abrir</Link>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {rows.length > limit && (
                    <button type="button" className="btn mt-4" onClick={() => setLimit(limit + 20)}>Mostrar mais ({rows.length - limit} restantes)</button>
                  )}
                </Card>
              </>
            )}
          </div>
        )}
    </section>
  );
}

function CategoryBar({ label, value, pct, color, dim }: { label: string; value: number; pct: number; color: string; dim: boolean }) {
  return (
    <span className="block">
      <span className="flex justify-between gap-3 text-sm mb-1">
        <span className="truncate font-semibold">{label}</span><span className="num">{brl(value)}</span>
      </span>
      <span className={clsx('block h-3', dim && 'opacity-40')} style={{ width: `${Math.max(1, pct)}%`, background: color }} aria-hidden />
    </span>
  );
}
