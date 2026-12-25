import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash } from 'pixelarticons/react';
import { accountsApi, categoriesApi, planningApi, transactionsApi } from '../services/endpoints';
import { Card, EmptyState, ErrorState, Figures, PageHeader, SkeletonRows } from '../components/ui/Card';
import { brl, ConfirmButton, Field, Input, Modal, Money, Segments, Select } from '../components/ui/Form';
import { useToast } from '../components/ui/Toast';
import { problemDetailMessage } from '../services/api';
import { useUrlFlag } from '../hooks/useUrlFlag';
import { formatDate, todayInput } from '../utils/format';
import { INCOME_KIND_LABELS, INCOME_KIND_OPTIONS, incomeKindLabel } from '../lib/labels';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

type Period = 'current' | 'previous' | 'all' | 'custom';

export function TransactionsPage() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useUrlFlag('novo');

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const [period, setPeriod] = useState<Period>('current');
  const [from, setFrom] = useState(iso(new Date(year, month - 1, 1)));
  const [to, setTo] = useState(todayInput());
  const ranged = Boolean(from && to);

  const transactions = useQuery({
    queryKey: ['transactions', page],
    queryFn: () => transactionsApi.list(page, 50).then((r) => r.data),
    enabled: !ranged,
  });
  const inPeriod = useQuery({
    queryKey: ['transactions-period', from, to],
    queryFn: () => transactionsApi.period(from, to).then((r) => r.data),
    enabled: ranged,
  });
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => accountsApi.list().then((r) => r.data) });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoriesApi.list().then((r) => r.data) });
  const planning = useQuery({
    queryKey: ['planning-summary', year, month],
    queryFn: () => planningApi.summary(year, month).then((r) => r.data),
  });

  const remove = useMutation({
    mutationFn: (id: string) => transactionsApi.remove(id),
    onSuccess: () => {
      notify('success', 'Entrada removida');
      void qc.invalidateQueries();
    },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const source = ranged ? inPeriod : transactions;
  const incomes = useMemo(() => {
    const list = ranged ? (inPeriod.data ?? []) : (transactions.data?.content ?? []);
    return list.filter((t) => t.type === 'INCOME');
  }, [ranged, inPeriod.data, transactions.data]);

  const kinds = INCOME_KIND_OPTIONS
    .map((o) => ({ ...o, total: incomes.filter((t) => (t.incomeKind ?? 'OTHER') === o.value).reduce((acc, t) => acc + t.amount, 0) }))
    .filter((o) => o.total > 0 || o.value === filter);
  const visible = filter === 'ALL' ? incomes : incomes.filter((t) => (t.incomeKind ?? 'OTHER') === filter);
  const total = visible.reduce((acc, t) => acc + t.amount, 0);
  const categoryName = (id?: string | null) => (id && categories.data?.find((c) => c.id === id)?.name) || null;

  const applyPeriod = (value: Period) => {
    setPeriod(value);
    setPage(0);
    if (value === 'current') { setFrom(iso(new Date(year, month - 1, 1))); setTo(todayInput()); }
    if (value === 'previous') { setFrom(iso(new Date(year, month - 2, 1))); setTo(iso(new Date(year, month - 1, 0))); }
    if (value === 'all') { setFrom(''); setTo(''); }
    if (value === 'custom' && !ranged) { setFrom(iso(new Date(year, month - 1, 1))); setTo(todayInput()); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Entradas" subtitle="Salário, extras, aportes, estimativas e feriados remunerados.">
        <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}><Plus aria-hidden /> Nova entrada</button>
      </PageHeader>

      <Figures
        items={[
          { label: 'Entrou neste mês', value: brl(planning.data?.monthIncome ?? 0) },
          { label: 'Gastos planejados', value: brl(planning.data?.total ?? 0) },
          { label: 'Saldo total', value: brl(planning.data?.totalBalance ?? 0), hint: 'Depois de todo o planejamento do mês', tone: (planning.data?.totalBalance ?? 0) < 0 ? 'negative' : undefined },
        ]}
      />

      <Card>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Segments
            label="Período das entradas"
            value={period}
            onChange={applyPeriod}
            options={[
              { value: 'current', label: 'Este mês' },
              { value: 'previous', label: 'Mês anterior' },
              { value: 'all', label: 'Tudo' },
              { value: 'custom', label: 'Período' },
            ]}
          />
          {period === 'custom' && (
            <div className="flex gap-3">
              <Field label="De"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="Até"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
            </div>
          )}
        </div>

        {kinds.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Filtrar por natureza">
            <button type="button" className="choice !py-1.5 text-sm font-semibold" aria-pressed={filter === 'ALL'} onClick={() => setFilter('ALL')}>Todas</button>
            {kinds.map((k) => (
              <button key={k.value} type="button" className="choice !py-1.5 text-sm" aria-pressed={filter === k.value} onClick={() => setFilter(filter === k.value ? 'ALL' : k.value)}>
                <strong>{k.label}</strong> <span className="num">{brl(k.total)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-5">
          {source.isLoading ? <SkeletonRows rows={5} /> : source.isError ? <ErrorState onRetry={() => void source.refetch()} /> : visible.length === 0 ? (
            <EmptyState
              icon="coins"
              title="Nenhuma entrada neste período"
              subtitle="Registre o salário ou outra renda para começar a planejar o mês."
              action={<button type="button" className="btn" onClick={() => setModalOpen(true)}>Registrar entrada</button>}
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th className="max-sm:hidden">Data</th>
                  <th>Descrição</th>
                  <th className="max-sm:hidden">Natureza</th>
                  <th className="max-md:hidden">Categoria</th>
                  <th className="right">Valor</th>
                  <th><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr key={t.id}>
                    <td className="max-sm:hidden whitespace-nowrap">{formatDate(t.date)}</td>
                    <td>
                      <span className="font-semibold break-words">{t.description}</span>
                      <span className="block sm:hidden text-sm text-muted">{formatDate(t.date)}, {incomeKindLabel(t.incomeKind).toLowerCase()}</span>
                    </td>
                    <td className="max-sm:hidden"><span className="tag">{incomeKindLabel(t.incomeKind)}</span></td>
                    <td className="max-md:hidden text-muted">{categoryName(t.categoryId) ?? 'Sem categoria'}</td>
                    <td className="right font-semibold"><Money value={t.amount} /></td>
                    <td className="right w-12">
                      <ConfirmButton label={`Remover ${t.description}`} onConfirm={() => remove.mutate(t.id)} disabled={remove.isPending}>
                        <Trash width={20} height={20} aria-hidden />
                      </ConfirmButton>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="!border-0 max-sm:hidden" />
                  <td className="!border-0 text-muted">{visible.length} {visible.length === 1 ? 'entrada' : 'entradas'}</td>
                  <td className="!border-0 max-sm:hidden" /><td className="!border-0 max-md:hidden" />
                  <td className="!border-0 right font-semibold"><Money value={total} /></td>
                  <td className="!border-0" />
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {!ranged && (transactions.data?.totalElements ?? 0) > 50 && (
          <div className="flex justify-between items-center pt-4">
            <button type="button" className="btn" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</button>
            <span className="num text-sm text-muted">
              Página {page + 1} de {Math.max(1, Math.ceil((transactions.data?.totalElements ?? 0) / 50))}
            </span>
            <button type="button" className="btn" disabled={(page + 1) * 50 >= (transactions.data?.totalElements ?? 0)} onClick={() => setPage((p) => p + 1)}>Próxima</button>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} title="Nova entrada" onClose={() => setModalOpen(false)}>
        <IncomeForm accounts={accounts.data ?? []} accountsLoaded={accounts.isSuccess} categories={categories.data ?? []} onDone={() => setModalOpen(false)} />
      </Modal>
    </div>
  );
}

function IncomeForm({ accounts, accountsLoaded, categories, onDone }: {
  accounts: { id: string; name: string }[];
  accountsLoaded: boolean;
  categories: { id: string; name: string; kind: string }[];
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [form, setForm] = useState({
    incomeKind: 'SALARY', accountId: '', categoryId: '', amount: '', date: todayInput(), description: '',
  });
  // com uma conta só não há o que escolher
  const accountId = form.accountId || (accounts.length === 1 ? accounts[0].id : '');

  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => transactionsApi.create(body),
    onSuccess: () => {
      notify('success', 'Entrada registrada · +10 XP');
      void qc.invalidateQueries();
      onDone();
    },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  if (accountsLoaded && accounts.length === 0) {
    return (
      <EmptyState
        title="Falta uma conta para receber o dinheiro"
        subtitle="Cadastre o banco ou a carteira onde a entrada cai. Leva poucos segundos."
        action={<Link to="/app/settings?aba=contas&novo=1" className="btn-primary">Cadastrar conta</Link>}
      />
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate({
          type: 'INCOME',
          incomeKind: form.incomeKind,
          accountId,
          categoryId: form.categoryId || undefined,
          amount: form.amount,
          date: form.date,
          description: form.description.trim() || INCOME_KIND_LABELS[form.incomeKind],
        });
      }}
    >
      <Field label="Valor (R$)">
        <Input
          type="number" inputMode="decimal" step="0.01" min="0.01" required placeholder="0,00"
          className="figure !text-3xl !h-14" value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
        />
      </Field>
      <fieldset>
        <legend className="label">O que é?</legend>
        <div className="flex flex-wrap gap-2">
          {INCOME_KIND_OPTIONS.map((o) => (
            <button key={o.value} type="button" className="choice !py-1.5 text-sm font-semibold" aria-pressed={form.incomeKind === o.value} onClick={() => setForm({ ...form, incomeKind: o.value })}>
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Conta">
          <Select required value={accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>
            <option value="">Selecione</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Field label="Data">
          <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </Field>
      </div>
      <Field label="Descrição (opcional)">
        <Input maxLength={255} placeholder={INCOME_KIND_LABELS[form.incomeKind]} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <Field label="Categoria (opcional)">
        <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
          <option value="">Sem categoria</option>
          {categories.filter((c) => c.kind === 'INCOME').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>
      <button className="btn-primary w-[calc(100%-4px)]" disabled={create.isPending}>{create.isPending ? 'Salvando…' : 'Salvar entrada'}</button>
    </form>
  );
}
