import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Pencil, Plus } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';
import { accountsApi, aiSettingsApi, categoriesApi, planApi, usersApi } from '../services/endpoints';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, SkeletonRows } from '../components/ui/Card';
import { brl, Field, Input, Modal, Money, Select, Switch } from '../components/ui/Form';
import { PasswordInput, PasswordRules } from '../components/ui/PasswordInput';
import { Meter } from '../components/ui/Progress';
import { newPassword } from '../lib/password';
import { Icon } from '../components/pixel/Sprite';
import { useAuth } from '../contexts/AuthContext';
import { usePlan } from '../hooks/usePlan';
import { useUrlFlag, useUrlValue } from '../hooks/useUrlFlag';
import { useToast } from '../components/ui/Toast';
import { problemDetailMessage } from '../services/api';
import { downloadBlob } from '../lib/download';
import { formatDate } from '../utils/format';
import { ACCOUNT_TYPE_OPTIONS, BANKS, accountCardLabel, accountTypeLabel } from '../lib/labels';
import type { IconName } from '../lib/pixel/icons';
import type { Account } from '../types';

const TABS = ['perfil', 'contas', 'categorias', 'plano', 'assistente', 'privacidade'] as const;
type Tab = (typeof TABS)[number];

const TAB_INFO: Record<Tab, { label: string; icon: IconName }> = {
  perfil: { label: 'Perfil e modo', icon: 'star' },
  contas: { label: 'Contas e cartões', icon: 'chest' },
  categorias: { label: 'Categorias', icon: 'folder' },
  plano: { label: 'Plano', icon: 'gem' },
  assistente: { label: 'Assistente', icon: 'robot' },
  privacidade: { label: 'Privacidade e segurança', icon: 'shield' },
};

export function SettingsPage() {
  const [tab, setTab] = useUrlValue<Tab>('aba', TABS);
  return (
    <div className="space-y-5">
      <PageHeader title="Ajustes" />
      <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] items-start">
        <div className="frame bg-card flex lg:flex-col overflow-x-auto" role="tablist" aria-label="Seções dos ajustes">
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" id={`aba-${t}`} aria-selected={tab === t} aria-controls="painel-ajustes" onClick={() => setTab(t)} className="segment !py-2 !gap-3 shrink-0">
              <Icon name={TAB_INFO[t].icon} size={24} /> {TAB_INFO[t].label}
            </button>
          ))}
        </div>
        <div id="painel-ajustes" role="tabpanel" aria-labelledby={`aba-${tab}`} className="space-y-5 min-w-0">
          {tab === 'perfil' && <ProfileTab />}
          {tab === 'contas' && <AccountsTab />}
          {tab === 'categorias' && <CategoriesTab />}
          {tab === 'plano' && <PlanTab />}
          {tab === 'assistente' && <AssistantTab onUpgrade={() => setTab('plano')} />}
          {tab === 'privacidade' && <PrivacyTab />}
        </div>
      </div>
    </div>
  );
}

function ProfileTab() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { profile, refreshProfile } = useAuth();
  const update = useMutation({
    mutationFn: (body: Record<string, unknown>) => usersApi.updateProfile(body),
    onSuccess: () => { notify('success', 'Perfil atualizado'); void refreshProfile(); void qc.invalidateQueries(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  if (!profile) return <Card><SkeletonRows /></Card>;

  return (
    <>
      <Card title="Como você usa o InvestIA">
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            { id: 'BASIC', icon: 'coin', title: 'Controle de gastos', text: 'Entradas, planejamento e relatórios. Simples e direto.' },
            { id: 'ADVANCED', icon: 'sprout', title: 'Gastos e investimentos', text: 'Tudo do básico mais metas, carteira, proventos e aportes.' },
          ] as const).map((opt) => {
            const active = (profile.experienceLevel ?? 'BASIC') === opt.id;
            return (
              <button key={opt.id} type="button" aria-pressed={active} disabled={update.isPending} onClick={() => !active && update.mutate({ experienceLevel: opt.id })} className="choice flex items-start gap-3 !p-4">
                <Icon name={opt.icon} size={48} />
                <span>
                  <span className="flex items-center gap-1 font-semibold">{opt.title}{active && <Check width={20} height={20} aria-hidden className="text-accent" />}</span>
                  <span className="block text-sm text-muted mt-0.5">{opt.text}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted mt-3">Trocar de modo só muda o que aparece na navegação. Nenhum dado é apagado.</p>
      </Card>
      <Card title="Perfil">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Perfil de investidor">
            <Select value={profile.investorProfile} onChange={(e) => update.mutate({ investorProfile: e.target.value })}>
              <option value="CONSERVADOR">Conservador</option>
              <option value="MODERADO">Moderado</option>
              <option value="ARROJADO">Arrojado</option>
            </Select>
          </Field>
          <Field label="Fuso horário">
            <Input
              defaultValue={profile.timezone ?? 'America/Sao_Paulo'}
              onBlur={(e) => e.target.value !== profile.timezone && update.mutate({ timezone: e.target.value })}
            />
          </Field>
        </div>
      </Card>
    </>
  );
}

const EMPTY_ACCOUNT = {
  name: '', type: 'CHECKING', institution: '', initialBalance: '0',
  hasCreditCard: false, closingDay: '1', dueDay: '10', limitTotal: '0', limitUsed: '0',
};

function AccountsTab() {
  const { plan } = usePlan();
  const [creating, setCreating] = useUrlFlag('novo');
  const [editing, setEditing] = useState<Account | null>(null);
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => accountsApi.list().then((r) => r.data) });
  const close = () => { setCreating(false); setEditing(null); };

  return (
    <Card title="Contas e cartões" action={<button type="button" className="btn-primary" onClick={() => setCreating(true)}><Plus aria-hidden /> Nova conta</button>}>
      {plan && plan.maxAccounts > 0 && <p className="text-sm text-muted mb-4">Você usa {plan.accountsUsed} de {plan.maxAccounts} contas do plano {plan.label}.</p>}
      {accounts.isLoading ? <SkeletonRows /> : accounts.isError ? <ErrorState onRetry={() => void accounts.refetch()} /> : !accounts.data?.length ? (
        <EmptyState title="Nenhuma conta cadastrada" subtitle="Cadastre o banco ou a carteira onde seu dinheiro fica para lançar entradas." action={<button type="button" className="btn" onClick={() => setCreating(true)}>Cadastrar conta</button>} />
      ) : (
        <ul className="divide-y-2 divide-line">
          {accounts.data.map((a) => {
            const card = a.card;
            const pct = card && card.limitTotal > 0 ? (card.limitUsed / card.limitTotal) * 100 : 0;
            return (
              <li key={a.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <Icon name={a.type === 'INVESTMENT' ? 'chart' : a.type === 'CASH' ? 'coins' : 'chest'} size={32} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{a.name}</p>
                    <p className="text-sm text-muted">{[accountTypeLabel(a.type), a.institution, accountCardLabel(Boolean(card))].filter(Boolean).join(', ')}</p>
                  </div>
                  <Money value={a.balance} className="font-semibold" />
                  <button type="button" className="btn-quiet !px-2" onClick={() => setEditing(a)} aria-label={`Editar ${a.name}`} title="Editar"><Pencil width={20} height={20} aria-hidden /></button>
                </div>
                {card && (
                  <div className="mt-3 sm:pl-11">
                    <p className="flex flex-wrap justify-between gap-x-4 text-sm mb-1.5">
                      <span>Limite livre: <strong className="num">{brl(card.limitAvailable)}</strong> <span className="text-muted">de {brl(card.limitTotal)}</span></span>
                      <span className="text-muted">Fecha dia {card.closingDay}, vence dia {card.dueDay}</span>
                    </p>
                    <Meter pct={pct} tone={pct >= 80 ? 'danger' : 'accent'} label={`Limite usado de ${a.name}`} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Modal open={creating || !!editing} title={editing ? 'Editar conta' : 'Nova conta'} onClose={close}>
        <AccountForm key={editing?.id ?? 'nova'} editing={editing} onDone={close} />
      </Modal>
    </Card>
  );
}

function AccountForm({ editing, onDone }: { editing: Account | null; onDone: () => void }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [form, setForm] = useState(editing ? {
    name: editing.name,
    type: editing.type,
    institution: editing.institution ?? '',
    initialBalance: String(editing.initialBalance ?? 0),
    hasCreditCard: Boolean(editing.card),
    closingDay: String(editing.card?.closingDay ?? 1),
    dueDay: String(editing.card?.dueDay ?? 10),
    limitTotal: String(editing.card?.limitTotal ?? 0),
    limitUsed: String(editing.card?.limitUsed ?? 0),
  } : EMPTY_ACCOUNT);

  const save = useMutation({
    mutationFn: () => {
      const c = form.hasCreditCard;
      const body = {
        name: form.name,
        type: form.type,
        institution: form.institution || undefined,
        initialBalance: form.initialBalance || '0',
        hasCreditCard: c,
        closingDay: c ? Number(form.closingDay) : undefined,
        dueDay: c ? Number(form.dueDay) : undefined,
        limitTotal: c ? form.limitTotal : undefined,
        limitUsed: c ? form.limitUsed : undefined,
      };
      return editing ? accountsApi.update(editing.id, body) : accountsApi.create(body);
    },
    onSuccess: () => { notify('success', editing ? 'Conta atualizada' : 'Conta criada'); void qc.invalidateQueries(); onDone(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Field label="Nome"><Input required placeholder="Ex.: Conta do dia a dia" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <Field label="Banco ou instituição (opcional)">
        <Input list="bancos" maxLength={120} placeholder="Ex.: Nubank" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />
        <datalist id="bancos">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, hasCreditCard: e.target.value === 'CREDIT_CARD' || form.hasCreditCard })}>
            {ACCOUNT_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label="Saldo inicial (R$)"><Input type="number" step="0.01" value={form.initialBalance} onChange={(e) => setForm({ ...form, initialBalance: e.target.value })} /></Field>
      </div>
      <Switch label="Tem cartão de crédito" checked={form.hasCreditCard} onChange={(e) => setForm({ ...form, hasCreditCard: e.target.checked })} />
      {form.hasCreditCard && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fatura fecha no dia"><Input type="number" min="1" max="28" required value={form.closingDay} onChange={(e) => setForm({ ...form, closingDay: e.target.value })} /></Field>
          <Field label="Fatura vence no dia"><Input type="number" min="1" max="28" required value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value })} /></Field>
          <Field label="Limite total (R$)"><Input type="number" step="0.01" min="0" value={form.limitTotal} onChange={(e) => setForm({ ...form, limitTotal: e.target.value })} /></Field>
          <Field label="Já usado (R$)"><Input type="number" step="0.01" min="0" value={form.limitUsed} onChange={(e) => setForm({ ...form, limitUsed: e.target.value })} /></Field>
        </div>
      )}
      <button className="btn-primary w-[calc(100%-4px)]" disabled={save.isPending}>{save.isPending ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar conta'}</button>
    </form>
  );
}

function CategoriesTab() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [form, setForm] = useState({ name: '', kind: 'EXPENSE' });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoriesApi.list().then((r) => r.data) });
  const create = useMutation({
    mutationFn: () => categoriesApi.create(form),
    onSuccess: () => { notify('success', 'Categoria criada'); void qc.invalidateQueries({ queryKey: ['categories'] }); setForm({ ...form, name: '' }); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  return (
    <Card title="Categorias">
      <form className="flex flex-wrap items-end gap-3 mb-6" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <div className="flex-1 min-w-48"><Field label="Nova categoria"><Input required placeholder="Ex.: Pets" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field></div>
        <div className="w-36">
          <Field label="Tipo">
            <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="EXPENSE">Despesa</option>
              <option value="INCOME">Receita</option>
            </Select>
          </Field>
        </div>
        <button className="btn-primary" disabled={create.isPending}>Criar categoria</button>
      </form>
      {categories.isLoading ? <SkeletonRows /> : (
        <div className="grid gap-6 sm:grid-cols-2">
          {([['EXPENSE', 'Despesas'], ['INCOME', 'Receitas']] as const).map(([kind, title]) => {
            const list = (categories.data ?? []).filter((c) => c.kind === kind);
            return (
              <section key={kind}>
                <h3 className="font-semibold mb-2">{title}</h3>
                {list.length ? (
                  <ul className="flex flex-wrap gap-2">{list.map((c) => <li key={c.id} className="tag !text-content">{c.name}</li>)}</ul>
                ) : <p className="text-muted">Nenhuma ainda.</p>}
              </section>
            );
          })}
        </div>
      )}
    </Card>
  );
}

const PLAN_ROWS = [
  ['Contas', '3', 'Ilimitadas'],
  ['Metas', '3', 'Ilimitadas'],
  ['Assistente', 'Modo local', 'IA, 300 mil tokens por mês'],
  ['Relatórios', 'CSV', 'CSV e PDF'],
  ['Leitura de faturas', 'Não incluída', 'PDF por IA'],
];

function PlanTab() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { refreshProfile } = useAuth();
  const { plan } = usePlan();
  const change = useMutation({
    mutationFn: (body: { plan: 'FREE' | 'PRO'; months?: number }) => planApi.change(body),
    onSuccess: () => { notify('success', 'Plano atualizado'); void qc.invalidateQueries(); void refreshProfile(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  if (!plan) return <Card><Skeleton className="h-56" /></Card>;
  return (
    <Card title="Seu plano" action={<span className={plan.paid ? 'tag-warning' : 'tag'}>{plan.label}{plan.expiresAt && `, até ${formatDate(plan.expiresAt)}`}</span>}>
      <table className="table">
        <thead><tr><th>Recurso</th><th className={clsx(!plan.paid && '!text-accent')}>Gratuito</th><th className={clsx(plan.paid && '!text-accent')}>Pro</th></tr></thead>
        <tbody>
          {PLAN_ROWS.map(([name, free, pro]) => <tr key={name}><td className="font-semibold">{name}</td><td className="text-muted">{free}</td><td>{pro}</td></tr>)}
        </tbody>
      </table>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        {plan.paid
          ? <button type="button" className="btn" onClick={() => change.mutate({ plan: 'FREE' })} disabled={change.isPending}>Voltar ao gratuito</button>
          : plan.manualActivation && <button type="button" className="btn-primary" onClick={() => change.mutate({ plan: 'PRO', months: 1 })} disabled={change.isPending}>{change.isPending ? 'Ativando…' : 'Ativar Pro sem cobrança'}</button>}
        <p className="text-sm text-muted flex-1 min-w-56">{plan.manualActivation ? 'Ativação manual liberada por quem mantém este site. Nada é cobrado.' : 'A assinatura do Pro ainda não está à venda. Nada é cobrado de você.'}</p>
      </div>
    </Card>
  );
}

function AssistantTab({ onUpgrade }: { onUpgrade: () => void }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { plan } = usePlan();
  const settings = useQuery({ queryKey: ['ai-settings'], queryFn: () => aiSettingsApi.get().then((r) => r.data) });
  const [model, setModel] = useState('');
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);
  useEffect(() => { if (settings.data) setModel(settings.data.model); }, [settings.data]);

  const save = useMutation({
    mutationFn: () => aiSettingsApi.save({ model }),
    onSuccess: () => { setTest(null); notify('success', 'Modelo do assistente salvo'); void qc.invalidateQueries({ queryKey: ['ai-settings'] }); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  const runTest = useMutation({
    mutationFn: () => aiSettingsApi.test().then((r) => r.data),
    onSuccess: (data) => { setTest({ ok: data.ok, message: data.message }); void qc.invalidateQueries({ queryKey: ['ai-settings'] }); },
    onError: (e) => setTest({ ok: false, message: problemDetailMessage(e) }),
  });

  if (!plan) return <Card><Skeleton className="h-44" /></Card>;
  if (!plan.cloudAi) {
    return (
      <Card title="Assistente" action={<span className="tag">Modo local</span>}>
        <p className="max-w-[65ch]">
          No plano Gratuito o assistente entende pedidos de registro, planejamento e consulta, sem custo de IA.
          No Pro ele conversa livremente e lê faturas em PDF.
        </p>
        <button type="button" className="btn mt-4" onClick={onUpgrade}>Comparar planos</button>
      </Card>
    );
  }
  const usage = settings.data?.usage;
  return (
    <Card title="Assistente" action={<span className={settings.data?.configured ? 'tag-success' : 'tag'}>{settings.data?.configured ? 'IA conectada' : 'Modo local'}</span>}>
      <p className="max-w-[65ch]">O assistente usa a IA da plataforma, sem chave para você configurar. O modelo padrão, deepseek-flash, é o mais barato.</p>
      {usage && (
        <div className="mt-5">
          <p className="flex flex-wrap justify-between gap-x-4 text-sm mb-1.5">
            <span className="font-semibold">Tokens usados no mês</span>
            <span className="num text-muted">{usage.usedTokens.toLocaleString('pt-BR')} de {usage.quotaTokens.toLocaleString('pt-BR')}</span>
          </p>
          <Meter pct={usage.usedPct} tone={usage.usedPct >= 90 ? 'danger' : 'accent'} blocks={30} label="Cota de tokens usada" />
        </div>
      )}
      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="flex-1 min-w-48">
          <Field label="Modelo">
            <Select value={model} onChange={(e) => setModel(e.target.value)}>
              {(settings.data?.models ?? []).map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
          </Field>
        </div>
        <button className="btn-primary" disabled={save.isPending || model === settings.data?.model}>Salvar modelo</button>
        <button type="button" className="btn" onClick={() => runTest.mutate()} disabled={runTest.isPending}>{runTest.isPending ? 'Testando…' : 'Testar conexão'}</button>
      </form>
      {test && <p role="status" className={clsx('mt-3 font-semibold', test.ok ? 'text-success' : 'text-danger')}>{test.message}</p>}
    </Card>
  );
}

/** Trocar a senha derruba todas as sessões; esta entra de novo com a senha nova. */
function PasswordCard() {
  const { notify } = useToast();
  const { profile, login } = useAuth();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState<{ field: 'next' | 'confirm'; message: string } | null>(null);
  const change = useMutation({
    mutationFn: async () => {
      await usersApi.changePassword({ currentPassword: form.current, newPassword: form.next });
      if (profile) await login(profile.email, form.next);
    },
    onSuccess: () => { notify('success', 'Senha trocada. Os outros aparelhos precisarão entrar de novo'); setForm({ current: '', next: '', confirm: '' }); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = newPassword.safeParse(form.next);
    if (!check.success) return setError({ field: 'next', message: check.error.issues[0].message });
    if (form.next !== form.confirm) return setError({ field: 'confirm', message: 'As senhas não são iguais' });
    setError(null);
    change.mutate();
  };
  return (
    <Card title="Trocar senha">
      <form className="space-y-4" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Senha atual"><PasswordInput autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} /></Field>
          <Field label="Senha nova" error={error?.field === 'next' ? error.message : undefined}><PasswordInput autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} /></Field>
          <Field label="Repita a senha nova" error={error?.field === 'confirm' ? error.message : undefined}><PasswordInput autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} /></Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PasswordRules value={form.next} />
          <button className="btn-primary" disabled={!form.current || !form.next || change.isPending}>{change.isPending ? 'Trocando…' : 'Trocar senha'}</button>
        </div>
      </form>
    </Card>
  );
}

function PrivacyTab() {
  const { notify } = useToast();
  const { profile, logout, refreshProfile } = useAuth();
  const marketing = useMutation({
    mutationFn: (marketingOptIn: boolean) => usersApi.updateProfile({ marketingOptIn }),
    onSuccess: async () => { await refreshProfile(); notify('success', 'Preferência salva'); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const exportData = useMutation({
    mutationFn: () => usersApi.exportData(),
    onSuccess: ({ data }) => downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'investia-dados.json'),
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => usersApi.deleteAccount(password),
    onSuccess: () => { notify('success', 'Conta excluída'); logout(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  return (
    <>
      <PasswordCard />
      <Card title="Seus dados (LGPD)">
        <div className="flex flex-wrap items-center gap-4">
          <p className="flex-1 min-w-56">Baixe tudo o que o InvestIA guarda sobre você, em um arquivo JSON.</p>
          <button type="button" className="btn" onClick={() => exportData.mutate()} disabled={exportData.isPending}><Download aria-hidden /> Exportar meus dados</button>
        </div>
        <p className="mt-4 text-sm">Saiba como tratamos seus dados na <Link to="/privacidade" className="link">política de privacidade</Link> e nos <Link to="/termos" className="link">termos de uso</Link>.</p>
      </Card>
      <Card title="Novidades por e-mail">
        <Switch
          label="Quero receber novidades e dicas por e-mail"
          checked={profile?.marketingOptIn ?? false}
          disabled={!profile || marketing.isPending}
          onChange={(e) => marketing.mutate(e.target.checked)}
        />
      </Card>
      <Card title="Excluir conta">
        <div className="flex flex-wrap items-center gap-4">
          <p className="flex-1 min-w-56">Apaga sua conta e todos os lançamentos, metas e operações. Não dá para desfazer. Só os registros de acesso ficam por 6 meses, como a lei exige.</p>
          <button type="button" className="btn-danger" onClick={() => { setTyped(''); setPassword(''); setConfirming(true); }}>Excluir minha conta</button>
        </div>
      </Card>
      <Modal open={confirming} title="Excluir sua conta?" onClose={() => setConfirming(false)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (typed === 'EXCLUIR' && password) remove.mutate(); }}>
          <p>Todos os seus dados serão apagados de forma permanente. Se quiser uma cópia, exporte antes.</p>
          <Field label="Digite EXCLUIR para confirmar"><Input autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
          <Field label="Sua senha"><PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={() => setConfirming(false)}>Manter minha conta</button>
            <button className="btn-danger" disabled={typed !== 'EXCLUIR' || !password || remove.isPending}>{remove.isPending ? 'Excluindo…' : 'Excluir tudo'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
