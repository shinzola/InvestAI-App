import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';
import { accountsApi, categoriesApi, planningApi } from '../services/endpoints';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, SkeletonRows } from '../components/ui/Card';
import { brl, ConfirmButton, Field, Input, Modal, Money, Segments, Select } from '../components/ui/Form';
import { MonthFlow } from '../components/MonthFlow';
import { SavingsPanel } from '../components/SavingsPanel';
import { Icon } from '../components/pixel/Sprite';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useExperience } from '../hooks/useExperience';
import { useUrlFlag } from '../hooks/useUrlFlag';
import { problemDetailMessage } from '../services/api';
import { coinPop } from '../lib/coinPop';
import { formatDate, todayInput } from '../utils/format';
import { PLANNING_KIND_LABELS } from '../lib/labels';
import type { Account, PlannedExpense } from '../types';

const monthLabel = (year: number, month: number) =>
  new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

const dayIso = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** Data padrão do gasto: hoje no mês corrente, dia 1 nos demais meses. */
const defaultDueDate = (year: number, month: number) => {
  const now = new Date();
  return year === now.getFullYear() && month === now.getMonth() + 1 ? todayInput() : dayIso(year, month, 1);
};

/** Vencimento da fatura no mês escolhido; se já passou, o do mês seguinte. */
const invoiceDue = (dueDay: number, reference: string) => {
  const [year, month] = reference.split('-').map(Number);
  const inMonth = (offset: number) => {
    const first = new Date(year, month - 1 + offset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return dayIso(first.getFullYear(), first.getMonth() + 1, Math.min(dueDay, last));
  };
  const due = inMonth(0);
  const isCurrentMonth = reference.slice(0, 7) === todayInput().slice(0, 7);
  return isCurrentMonth && due < todayInput() ? inMonth(1) : due;
};

const KIND_COLOR: Record<PlannedExpense['kind'], string> = {
  FIXED: 'var(--c1)', VARIABLE: 'var(--c5)', CREDIT_CARD: 'var(--c4)',
};

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

type Status = 'ALL' | 'PLANNED' | 'PAID';

export function PlanningPage() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { isAdvanced } = useExperience();
  const { profile } = useAuth();
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [day, setDay] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('ALL');
  const [creating, setCreating] = useUrlFlag('novo');
  const [editing, setEditing] = useState<PlannedExpense | null>(null);

  const listKey = ['planning', cursor.year, cursor.month];
  const list = useQuery({ queryKey: listKey, queryFn: () => planningApi.list(cursor.year, cursor.month).then((r) => r.data) });
  const summary = useQuery({
    queryKey: ['planning-summary', cursor.year, cursor.month],
    queryFn: () => planningApi.summary(cursor.year, cursor.month).then((r) => r.data),
  });
  const savings = useQuery({
    queryKey: ['planning-savings', cursor.year, cursor.month],
    queryFn: () => planningApi.savings(cursor.year, cursor.month).then((r) => r.data),
  });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoriesApi.list().then((r) => r.data) });
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => accountsApi.list().then((r) => r.data) });

  const toggle = useMutation({
    mutationFn: (id: string) => planningApi.togglePaid(id),
    // a marcação responde na hora e volta se o servidor recusar
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: listKey });
      const before = qc.getQueryData<PlannedExpense[]>(listKey);
      qc.setQueryData<PlannedExpense[]>(listKey, (items) =>
        items?.map((i) => (i.id === id ? { ...i, status: i.status === 'PAID' ? 'PLANNED' : 'PAID' } : i)));
      return { before };
    },
    onError: (e, _id, context) => {
      qc.setQueryData(listKey, context?.before);
      notify('error', problemDetailMessage(e));
    },
    onSettled: () => void qc.invalidateQueries(),
  });

  const remove = useMutation({
    mutationFn: (id: string) => planningApi.remove(id),
    onSuccess: () => { notify('success', 'Gasto removido'); void qc.invalidateQueries(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const items = useMemo(() => list.data ?? [], [list.data]);
  const byDate = useMemo(() => {
    const groups = new Map<string, PlannedExpense[]>();
    for (const item of items) groups.set(item.dueDate, [...(groups.get(item.dueDate) ?? []), item]);
    return groups;
  }, [items]);

  const shift = (delta: number) => {
    const d = new Date(cursor.year, cursor.month - 1 + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() + 1 });
    setDay(null);
  };

  const shown = [...byDate.entries()]
    .filter(([date]) => !day || date === day)
    .map(([date, group]) => [date, group.filter((i) => status === 'ALL' || i.status === status)] as const)
    .filter(([, group]) => group.length > 0)
    .sort(([a], [b]) => a.localeCompare(b));

  const isCurrent = cursor.year === today.getFullYear() && cursor.month === today.getMonth() + 1;
  const s = summary.data;

  return (
    <div className="space-y-5">
      <PageHeader title="Planejamento" subtitle="Escolha um dia no calendário para ver ou planejar os gastos dele.">
        {savings.data && savings.data.tips.length > 0 && (
          <a href="#economia" className="btn">
            <Icon name="chest" size={24} />
            {savings.data.monthSaving > 0 ? <span>Economize até <span className="num">{brl(savings.data.monthSaving)}</span> por mês</span> : 'Ver dicas de economia'}
          </a>
        )}
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}><Plus aria-hidden /> Novo gasto</button>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
        <div className="space-y-5 min-w-0">
          <section className="card !p-3 sm:!p-5" aria-label="Calendário">
            <div className="flex items-center gap-1 mb-3">
              <h2 className="card-title flex-1 first-letter:uppercase">{monthLabel(cursor.year, cursor.month)}</h2>
              {!isCurrent && <button type="button" className="btn-quiet" onClick={() => { setCursor({ year: today.getFullYear(), month: today.getMonth() + 1 }); setDay(null); }}>Hoje</button>}
              <button type="button" className="btn !px-2" onClick={() => shift(-1)} aria-label="Mês anterior"><ChevronLeft aria-hidden /></button>
              <button type="button" className="btn !px-2" onClick={() => shift(1)} aria-label="Próximo mês"><ChevronRight aria-hidden /></button>
            </div>
            <MonthGrid year={cursor.year} month={cursor.month} byDate={byDate} selected={day} onSelect={(d) => setDay(d === day ? null : d)} />
            <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm text-muted">
              {(['FIXED', 'VARIABLE', 'CREDIT_CARD'] as const).map((k) => (
                <li key={k} className="flex items-center gap-2"><span className="h-3 w-3" style={{ background: KIND_COLOR[k] }} aria-hidden /> {PLANNING_KIND_LABELS[k]}</li>
              ))}
              <li className="flex items-center gap-2"><span className="h-3 w-3 bg-line" aria-hidden /> Pago</li>
            </ul>
          </section>

          <Card title="Como o mês se divide">
            {s ? (
              <>
                <MonthFlow summary={s} showGoals={isAdvanced} />
                <dl className="mt-5 pt-4 border-t-2 border-line grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    ['Total planejado', s.total, `${s.paidCount} de ${s.count} pagos`],
                    ['Fixos', s.totalFixed], ['Individuais', s.totalVariable], ['Cartão', s.totalCreditCard],
                  ].map(([label, value, hint]) => (
                    <div key={label as string}>
                      <dt className="text-sm text-muted">{label}</dt>
                      <dd className="num font-semibold">{brl(value as number)}</dd>
                      {hint && <dd className="num text-sm text-muted">{hint}</dd>}
                    </div>
                  ))}
                </dl>
              </>
            ) : <Skeleton className="h-44" />}
          </Card>
        </div>

        <Card
          title={day ? new Date(`${day}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : 'Todos os gastos'}
          action={day && <button type="button" className="link text-sm" onClick={() => setDay(null)}>Ver o mês todo</button>}
        >
          <Segments
            label="Situação"
            value={status}
            onChange={setStatus}
            className="mb-4"
            options={[{ value: 'ALL', label: 'Todos' }, { value: 'PLANNED', label: 'A pagar' }, { value: 'PAID', label: 'Pagos' }]}
          />
          {list.isLoading ? <SkeletonRows /> : list.isError ? <ErrorState onRetry={() => void list.refetch()} /> : shown.length === 0 ? (
            <EmptyState
              icon="calendar"
              title={day ? 'Nada neste dia' : status === 'PLANNED' ? 'Nada a pagar' : status === 'PAID' ? 'Nenhum gasto pago ainda' : 'Nenhum gasto planejado'}
              subtitle={status === 'ALL' ? 'Adicione aluguel, contas fixas e compras do mês.' : undefined}
              action={status !== 'PAID' && <button type="button" className="btn" onClick={() => setCreating(true)}>{day ? 'Planejar neste dia' : 'Planejar um gasto'}</button>}
            />
          ) : (
            <div className="space-y-5">
              {shown.map(([date, group]) => (
                <section key={date}>
                  <h3 className="flex items-baseline justify-between text-sm font-semibold text-muted border-b-2 border-line pb-1">
                    <span>{formatDate(date)}{date === todayInput() && ', hoje'}</span>
                    <Money value={group.reduce((acc, i) => acc + i.amount, 0)} />
                  </h3>
                  <ul>
                    {group.map((item) => {
                      const paid = item.status === 'PAID';
                      const late = !paid && item.dueDate < todayInput();
                      return (
                        <li key={item.id} className="flex items-center gap-x-3 max-sm:gap-x-2 py-2 border-b border-line last:border-0">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={paid}
                            aria-label={`${item.description}: pago`}
                            title={paid ? 'Desmarcar pagamento' : 'Marcar como pago'}
                            className="check"
                            onClick={(e) => { if (!paid) coinPop(e.currentTarget); toggle.mutate(item.id); }}
                          >
                            <Check width={20} height={20} aria-hidden />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className={clsx('font-semibold break-words leading-snug', paid && 'line-through text-muted')}>{item.description}</p>
                            <p className="text-sm text-muted flex flex-wrap gap-x-2">
                              <span>{PLANNING_KIND_LABELS[item.kind]}</span>
                              {item.goalId && <span className="text-success font-semibold">Meta</span>}
                              {item.installmentTotal && item.installmentTotal > 1 && <span className="num">Parcela {item.installmentNumber} de {item.installmentTotal}</span>}
                              {item.kind === 'CREDIT_CARD' && item.invoiceDueDate && item.invoiceDueDate !== item.dueDate && <span>Fatura vence {formatDate(item.invoiceDueDate)}</span>}
                              {late && <span className="text-danger font-semibold">Atrasado</span>}
                            </p>
                          </div>
                          <div className="flex items-center gap-x-3 max-sm:flex-col max-sm:items-end">
                          <Money value={item.amount} className="font-semibold" />
                          <div className="flex -mr-2">
                            {!item.goalId && (
                              <button type="button" className="btn-quiet !px-2" onClick={() => setEditing(item)} aria-label={`Editar ${item.description}`} title="Editar">
                                <Pencil width={20} height={20} aria-hidden />
                              </button>
                            )}
                            <ConfirmButton label={`Remover ${item.description}`} onConfirm={() => remove.mutate(item.id)} disabled={remove.isPending}>
                              <Trash width={20} height={20} aria-hidden />
                            </ConfirmButton>
                          </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              {day && <button type="button" className="btn" onClick={() => setCreating(true)}><Plus aria-hidden /> Planejar neste dia</button>}
            </div>
          )}
        </Card>
      </div>

      {savings.isError && <ErrorState onRetry={() => void savings.refetch()} />}
      {savings.data && savings.data.tips.length > 0 && (
        <div id="economia" className="scroll-mt-20">
          <SavingsPanel
            key={`${profile?.email}-${cursor.year}-${cursor.month}`}
            owner={profile?.email ?? ''}
            plan={savings.data}
            month={`${cursor.year}-${String(cursor.month).padStart(2, '0')}`}
            items={items}
            onEdit={setEditing}
          />
        </div>
      )}

      <Modal
        open={creating || editing !== null}
        title={editing ? 'Editar gasto' : 'Novo gasto'}
        onClose={() => { setCreating(false); setEditing(null); }}
      >
        <PlanningForm
          key={editing?.id ?? day ?? 'novo'}
          editing={editing}
          initialDate={day ?? defaultDueDate(cursor.year, cursor.month)}
          categories={categories.data ?? []}
          cardAccounts={(accounts.data ?? []).filter((a) => a.card)}
          onDone={(date) => {
            setCreating(false);
            setEditing(null);
            // a fatura pode vencer em outro mês: mostra onde ela ficou
            const [year, month] = date.split('-').map(Number);
            if (year !== cursor.year || month !== cursor.month) {
              setCursor({ year, month });
              setDay(null);
            } else if (day && day !== date) {
              setDay(date);
            }
          }}
        />
      </Modal>
    </div>
  );
}

function MonthGrid({ year, month, byDate, selected, onSelect }: {
  year: number;
  month: number;
  byDate: Map<string, PlannedExpense[]>;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const offset = new Date(year, month - 1, 1).getDay();
  const days = new Date(year, month, 0).getDate();
  const today = todayInput();
  return (
    <div className="grid grid-cols-7 gap-[3px]">
      {WEEKDAYS.map((w) => <div key={w} className="text-center text-sm text-muted pb-1" aria-label={w}>{w.slice(0, 3)}</div>)}
      {Array.from({ length: offset }, (_, i) => <div key={`v${i}`} aria-hidden />)}
      {Array.from({ length: days }, (_, i) => {
        const date = dayIso(year, month, i + 1);
        const items = byDate.get(date) ?? [];
        const total = items.reduce((acc, x) => acc + x.amount, 0);
        const late = date < today && items.some((x) => x.status === 'PLANNED');
        const isSelected = selected === date;
        return (
          <button
            key={date}
            type="button"
            onClick={() => onSelect(date)}
            aria-pressed={isSelected}
            aria-label={`${i + 1}${date === today ? ', hoje' : ''}: ${items.length ? `${items.length} ${items.length === 1 ? 'gasto' : 'gastos'}, ${brl(total)}${late ? ', atrasado' : ''}` : 'sem gastos'}`}
            className={clsx(
              'flex flex-col min-h-13 sm:min-h-[4.75rem] p-1 sm:p-1.5 text-left hover:outline-2 hover:outline-accent focus-visible:!outline-offset-0',
              isSelected ? 'bg-accent text-card' : date === today ? 'bg-accent-soft' : 'bg-card-2',
            )}
          >
            <span className="flex items-center justify-between w-full">
              <span className={clsx('num text-sm', date === today && 'font-bold underline decoration-2 underline-offset-2')}>{i + 1}</span>
              {late && <span className="h-2 w-2 bg-danger" title="Há gasto atrasado" />}
            </span>
            <span className="mt-auto flex flex-wrap gap-[2px]">
              {items.slice(0, 5).map((x) => (
                <span key={x.id} className="h-2.5 w-2.5" style={{ background: x.status === 'PAID' ? 'var(--line)' : KIND_COLOR[x.kind] }} />
              ))}
              {items.length > 5 && <span className="text-xs leading-none">+{items.length - 5}</span>}
            </span>
            {total > 0 && <span className="hidden sm:block num text-xs truncate mt-1 w-full">{Math.round(total).toLocaleString('pt-BR')}</span>}
          </button>
        );
      })}
    </div>
  );
}

function PlanningForm({ editing, initialDate, categories, cardAccounts, onDone }: {
  editing: PlannedExpense | null;
  initialDate: string;
  categories: { id: string; name: string; kind: string }[];
  cardAccounts: Account[];
  onDone: (date: string) => void;
}) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [form, setForm] = useState({
    description: editing?.description ?? '',
    amount: editing ? String(editing.amount) : '',
    dueDate: editing?.dueDate ?? initialDate,
    kind: (editing?.kind ?? 'VARIABLE') as PlannedExpense['kind'],
    categoryId: editing?.categoryId ?? '',
    notes: editing?.notes ?? '',
    cardAccountId: editing?.cardAccountId ?? '',
    invoiceDate: editing?.kind === 'CREDIT_CARD' ? editing.dueDate : '',
    months: '1',
  });
  const isCard = form.kind === 'CREDIT_CARD';
  const cardAccountId = form.cardAccountId || (cardAccounts.length === 1 ? cardAccounts[0].id : '');
  const account = cardAccounts.find((a) => a.id === cardAccountId);
  const dueDate = !isCard ? form.dueDate
    : form.invoiceDate || (account?.card ? invoiceDue(account.card.dueDay, initialDate) : '');

  const repeats = !editing && form.kind !== 'VARIABLE';
  const months = repeats ? Number(form.months) || 1 : 1;
  const lastMonth = useMemo(() => {
    const [y, m] = dueDate.split('-').map(Number);
    return y && m ? monthLabel(new Date(y, m - 2 + months, 1).getFullYear(), new Date(y, m - 2 + months, 1).getMonth() + 1) : null;
  }, [dueDate, months]);

  const save = useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      editing ? planningApi.update(editing.id, body).then(() => 1) : planningApi.create(body).then((r) => r.data.length),
    onSuccess: (count) => {
      notify('success', editing ? 'Gasto atualizado' : isCard ? (count > 1 ? `${count} parcelas planejadas` : 'Fatura planejada') : count > 1 ? `Gasto planejado em ${count} meses` : 'Gasto planejado');
      void qc.invalidateQueries();
      onDone(dueDate);
    },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({
          description: form.description.trim() || (isCard && account ? `Fatura ${account.name}` : ''),
          amount: form.amount,
          dueDate,
          invoiceDueDate: isCard ? dueDate : undefined,
          kind: form.kind,
          categoryId: form.categoryId || undefined,
          notes: form.notes || undefined,
          cardAccountId: isCard ? cardAccountId || undefined : undefined,
          months: repeats ? months : undefined,
        });
      }}
    >
      <fieldset>
        <legend className="label">Tipo</legend>
        <div className="grid grid-cols-3 gap-2">
          {([['VARIABLE', 'Só neste mês'], ['FIXED', 'Todo mês'], ['CREDIT_CARD', 'Fatura do cartão']] as const).map(([value, label]) => (
            <button key={value} type="button" className="choice !px-2 !text-center text-sm font-semibold" aria-pressed={form.kind === value} onClick={() => setForm({ ...form, kind: value })}>
              <span className="block h-3 w-3 mx-auto mb-1.5" style={{ background: KIND_COLOR[value] }} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      {isCard && cardAccounts.length > 0 && (
        <Field label="Conta" hint={account?.card ? `Limite livre: ${brl(account.card.limitAvailable)}. Ao marcar como pago, o valor volta para o limite.` : undefined}>
          <Select required value={cardAccountId} onChange={(e) => setForm({ ...form, cardAccountId: e.target.value, invoiceDate: '', description: account && form.description === `Fatura ${account.name}` ? '' : form.description })}>
            <option value="">Selecione a conta</option>
            {cardAccounts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
      )}
      {isCard && cardAccounts.length === 0 && (
        <div className="panel text-sm">
          <p>Nenhuma conta sua tem cartão de crédito.</p>
          <Link to="/app/settings?aba=contas" className="link">Cadastrar o cartão em Ajustes</Link>
        </div>
      )}

      {!isCard && (
        <Field label="Descrição">
          <Input required maxLength={255} placeholder="Ex.: Aluguel, mercado, IPTU" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      )}
      <Field label={isCard ? 'Valor da parcela (R$)' : 'Valor (R$)'}>
        <Input
          type="number" inputMode="decimal" step="0.01" min="0.01" required placeholder="0,00"
          className="figure !text-3xl !h-14" value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
        />
      </Field>

      <Field label={isCard ? 'Vencimento da fatura' : 'Vencimento'} hint={isCard && account?.card ? `Pelo cadastro, vence todo dia ${account.card.dueDay}.` : undefined}>
        <Input type="date" required value={dueDate} onChange={(e) => setForm({ ...form, [isCard ? 'invoiceDate' : 'dueDate']: e.target.value })} />
      </Field>

      {repeats && (
        <Field
          label={isCard ? 'Parcelas que faltam pagar' : 'Repetir por quantos meses'}
          hint={months > 1 ? `${isCard ? `Total de ${brl((Number(form.amount) || 0) * months)}, uma por mês` : 'Será lançado todo mês'}, até ${lastMonth}.` : isCard ? 'Só esta fatura.' : 'Vale só para o mês escolhido.'}
        >
          <Select value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {isCard ? (n === 1 ? 'parcela' : 'parcelas') : n === 1 ? 'mês' : 'meses'}</option>)}
          </Select>
        </Field>
      )}
      {editing?.installmentTotal && editing.installmentTotal > 1 ? (
        <p className="text-sm text-muted">Parcela {editing.installmentNumber} de {editing.installmentTotal}. A alteração vale só para este mês.</p>
      ) : null}

      {isCard && (
        <Field label="Descrição (opcional)">
          <Input maxLength={255} placeholder={account ? `Fatura ${account.name}` : 'Ex.: Fatura de dezembro'} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Categoria (opcional)">
          <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">Sem categoria</option>
            {categories.filter((c) => c.kind === 'EXPENSE').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Observação (opcional)">
          <Input maxLength={255} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </div>
      <button className="btn-primary w-[calc(100%-4px)]" disabled={save.isPending || (isCard && !cardAccountId)}>
        {save.isPending ? 'Salvando…' : editing ? 'Salvar alterações' : isCard && months > 1 ? `Planejar ${months} parcelas` : isCard ? 'Planejar fatura' : months > 1 ? `Adicionar em ${months} meses` : 'Adicionar ao planejamento'}
      </button>
    </form>
  );
}
