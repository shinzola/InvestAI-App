import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash } from 'pixelarticons/react';
import { goalsApi } from '../services/endpoints';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui/Card';
import { brl, Field, Input, Modal, Money, Select, Slider } from '../components/ui/Form';
import { Meter } from '../components/ui/Progress';
import { Icon, Sprite } from '../components/pixel/Sprite';
import { useToast } from '../components/ui/Toast';
import { problemDetailMessage } from '../services/api';
import { useUrlFlag } from '../hooks/useUrlFlag';
import { PLANT_STAGES, plantStage, scene } from '../lib/pixel/scene';
import { coinPop } from '../lib/coinPop';
import { formatDate, todayInput } from '../utils/format';
import type { IconName } from '../lib/pixel/icons';
import type { Goal } from '../types';

// recharts é pesado: só entra depois que o resto da tela já apareceu
const SimulatorChart = lazy(() => import('../components/SimulatorChart'));

interface Preset {
  id: string;
  kind: 'RESERVA_EMERGENCIA' | 'VIAGEM' | 'IMOVEL' | 'APOSENTADORIA' | 'OUTRO';
  name: string;
  icon: IconName;
  hint: string;
  suggested: number;
}

const PRESETS: Preset[] = [
  { id: 'reserva', kind: 'RESERVA_EMERGENCIA', name: 'Reserva de emergência', icon: 'lifebuoy', hint: '6 meses de despesas', suggested: 15000 },
  { id: 'viagem', kind: 'VIAGEM', name: 'Viagem dos sonhos', icon: 'plane', hint: 'Aquela trip inesquecível', suggested: 8000 },
  { id: 'imovel', kind: 'IMOVEL', name: 'Entrada do imóvel', icon: 'key', hint: 'Sua casa própria', suggested: 60000 },
  { id: 'aposentadoria', kind: 'APOSENTADORIA', name: 'Aposentadoria', icon: 'sunrise', hint: 'Liberdade no futuro', suggested: 500000 },
  { id: 'carro', kind: 'OUTRO', name: 'Carro novo', icon: 'car', hint: 'Troca do veículo', suggested: 45000 },
  { id: 'educacao', kind: 'OUTRO', name: 'Educação', icon: 'cap', hint: 'Curso ou pós-graduação', suggested: 20000 },
  { id: 'casamento', kind: 'OUTRO', name: 'Casamento', icon: 'heart', hint: 'O grande dia', suggested: 30000 },
  { id: 'liberdade', kind: 'OUTRO', name: 'Liberdade financeira', icon: 'bird', hint: 'Viver de renda', suggested: 1000000 },
];

export function GoalsPage() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [picking, setPicking] = useUrlFlag('novo');
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [contributeTo, setContributeTo] = useState<Goal | null>(null);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);

  const goals = useQuery({ queryKey: ['goals'], queryFn: () => goalsApi.list().then((r) => r.data) });

  const fail = (e: unknown) => notify('error', problemDetailMessage(e));
  const refresh = () => void qc.invalidateQueries();

  const createMany = useMutation({
    mutationFn: async () => {
      const chosen = PRESETS.filter((p) => p.id in selected);
      for (const preset of chosen) {
        await goalsApi.create({ name: preset.name, kind: preset.kind, targetAmount: selected[preset.id] });
      }
      return chosen.length;
    },
    onSuccess: (count) => {
      notify('success', `${count} ${count === 1 ? 'meta plantada' : 'metas plantadas'} · +${count * 30} XP`);
      setSelected({});
      setPicking(false);
    },
    onError: fail,
    onSettled: refresh,
  });
  const contribute = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: string }) => goalsApi.contribute(id, { amount, date: todayInput() }),
    onSuccess: () => { notify('success', 'Aporte registrado'); refresh(); setContributeTo(null); },
    onError: fail,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => goalsApi.update(id, body),
    onSuccess: () => { notify('success', 'Meta atualizada'); refresh(); setEditing(null); },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: string) => goalsApi.remove(id),
    onSuccess: () => { notify('success', 'Meta apagada'); refresh(); setDeleting(null); },
    onError: fail,
  });
  const reset = useMutation({
    mutationFn: (id: string) => goalsApi.reset(id),
    onSuccess: () => { notify('success', 'Meta zerada'); refresh(); setEditing(null); },
    onError: fail,
  });

  const list = goals.data ?? [];
  const selectedCount = Object.keys(selected).length;
  const totalSelected = Object.values(selected).reduce((acc, v) => acc + (Number(v) || 0), 0);

  const togglePreset = (preset: Preset) => setSelected((prev) => {
    if (preset.id in prev) {
      const { [preset.id]: _removed, ...rest } = prev;
      return rest;
    }
    return { ...prev, [preset.id]: String(preset.suggested) };
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Metas" subtitle="Cada meta é uma planta: ela cresce conforme você aporta.">
        <button type="button" className="btn-primary" onClick={() => setPicking(true)}><Plus aria-hidden /> Plantar metas</button>
      </PageHeader>

      {goals.isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-80" />)}</div>
      ) : goals.isError ? <Card><ErrorState onRetry={() => void goals.refetch()} /></Card> : list.length === 0 ? (
        <Card>
          <EmptyState
            icon="sprout"
            title="Seu canteiro está livre"
            subtitle="Escolha entre objetivos prontos e defina quanto quer juntar em cada um."
            action={<button type="button" className="btn-primary" onClick={() => setPicking(true)}>Escolher minhas metas</button>}
          />
        </Card>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((g) => (
            <GoalPlot key={g.id} goal={g} onContribute={() => setContributeTo(g)} onEdit={() => setEditing(g)} onDelete={() => setDeleting(g)} />
          ))}
        </ul>
      )}

      <Simulator />

      <Modal open={picking} title="Escolha suas metas" onClose={() => setPicking(false)} wide>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => togglePreset(p)} aria-pressed={p.id in selected} className="choice flex flex-col items-center !text-center">
              <Icon name={p.icon} size={48} />
              <span className="mt-2 text-sm font-semibold leading-tight">{p.name}</span>
              <span className="text-[0.8125rem] text-muted leading-tight mt-0.5">{p.hint}</span>
            </button>
          ))}
        </div>

        {selectedCount > 0 && (
          <div className="mt-5 space-y-2">
            <h3 className="font-semibold">Quanto quer juntar em cada uma?</h3>
            {PRESETS.filter((p) => p.id in selected).map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <Icon name={p.icon} size={24} />
                <span className="flex-1 truncate">{p.name}</span>
                <Input
                  type="number" min="1" step="any" className="!w-36 num text-right"
                  value={selected[p.id]}
                  onChange={(e) => setSelected({ ...selected, [p.id]: e.target.value })}
                  aria-label={`Valor-alvo de ${p.name}, em reais`}
                />
              </div>
            ))}
            <p className="text-right text-muted">Total: <strong className="num text-content">{brl(totalSelected)}</strong></p>
          </div>
        )}

        <button
          type="button"
          className="btn-primary w-[calc(100%-4px)] mt-5"
          disabled={selectedCount === 0 || createMany.isPending || Object.values(selected).some((v) => !(Number(v) > 0))}
          onClick={() => createMany.mutate()}
        >
          {createMany.isPending ? 'Plantando…' : selectedCount === 0 ? 'Selecione ao menos uma meta' : `Plantar ${selectedCount} ${selectedCount === 1 ? 'meta' : 'metas'} · +${selectedCount * 30} XP`}
        </button>
      </Modal>

      <Modal open={!!contributeTo} title="Registrar aporte" onClose={() => setContributeTo(null)}>
        {contributeTo && (
          <ContributionForm goal={contributeTo} pending={contribute.isPending} onSubmit={(amount) => contribute.mutate({ id: contributeTo.id, amount })} />
        )}
      </Modal>

      <Modal open={!!editing} title="Editar meta" onClose={() => setEditing(null)}>
        {editing && (
          <GoalEditForm
            goal={editing}
            pending={update.isPending}
            resetting={reset.isPending}
            onSubmit={(body) => update.mutate({ id: editing.id, body })}
            onReset={() => reset.mutate(editing.id)}
          />
        )}
      </Modal>

      <Modal open={!!deleting} title="Apagar meta" onClose={() => setDeleting(null)}>
        {deleting && (
          <div className="space-y-4">
            <p>
              Apagar <strong>{deleting.name}</strong> remove também os aportes e os gastos que eles
              geraram no planejamento. Essa ação não pode ser desfeita.
            </p>
            <p className="text-muted">Já aportado: {brl(deleting.saved)} de {brl(deleting.targetAmount)}.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn" data-autofocus onClick={() => setDeleting(null)}>Manter meta</button>
              <button type="button" className="btn-danger" disabled={remove.isPending} onClick={() => remove.mutate(deleting.id)}>
                {remove.isPending ? 'Apagando…' : 'Apagar meta'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function GoalPlot({ goal: g, onContribute, onEdit, onDelete }: {
  goal: Goal; onContribute: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const stage = plantStage(g.progressPct);
  const done = g.progressPct >= 100;
  const preset = PRESETS.find((p) => p.name === g.name);
  return (
    <li className="card !p-0 flex flex-col">
      <div className="village relative h-40 shrink-0">
        <div className="absolute bottom-0 inset-x-0 h-7 bg-[#5cb85a] dark:bg-[#1d5a45] border-t-4 border-[#8fd14f] dark:border-[#2c7a58]" aria-hidden />
        <span key={stage} className="sprout-in absolute bottom-3 left-1/2 -ml-[42px]"><Sprite image={scene.plant(stage)} scale={3} /></span>
        <span className="absolute top-3 left-3 tag">{PLANT_STAGES[stage]}</span>
        <div className="absolute top-2 right-2 flex">
          <button type="button" className="btn-quiet !px-2 !text-[color:var(--sky-ink)] hover:!text-content" onClick={onEdit} aria-label={`Editar ${g.name}`} title="Editar meta"><Pencil width={20} height={20} aria-hidden /></button>
          <button type="button" className="btn-quiet !px-2 !text-[color:var(--sky-ink)] hover:!text-danger" onClick={onDelete} aria-label={`Apagar ${g.name}`} title="Apagar meta"><Trash width={20} height={20} aria-hidden /></button>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-2">
          <Icon name={preset?.icon ?? 'flag'} size={24} />
          <h2 className="font-semibold truncate flex-1" title={g.name}>{g.name}</h2>
          <span className="figure text-2xl">{Math.round(g.progressPct)}%</span>
        </div>
        <Meter pct={g.progressPct} tone={done ? 'coin' : 'success'} label={`Progresso de ${g.name}`} className="my-3" />
        <p className="num"><strong>{brl(g.saved)}</strong> <span className="text-muted">de {brl(g.targetAmount)}</span></p>
        <p className="text-sm text-muted mt-1 mb-4">
          {done ? 'Meta concluída.'
            : g.requiredMonthlyContribution > 0 ? <>Aporte sugerido: <strong className="num text-content">{brl(g.requiredMonthlyContribution)}</strong> por mês{g.targetDate && <>, até {formatDate(g.targetDate)}</>}</>
              : <>Sem prazo. <button type="button" className="link" onClick={onEdit}>Definir prazo</button> para calcular o aporte mensal.</>}
        </p>
        <button type="button" className={`${done ? 'btn' : 'btn-primary'} mt-auto`} onClick={onContribute}>Aportar</button>
      </div>
    </li>
  );
}

function ContributionForm({ goal, pending, onSubmit }: { goal: Goal; pending: boolean; onSubmit: (amount: string) => void }) {
  const [amount, setAmount] = useState('');
  const missing = Math.max(0, goal.targetAmount - goal.saved);
  const after = goal.targetAmount > 0 ? ((goal.saved + (Number(amount) || 0)) / goal.targetAmount) * 100 : 0;
  const stage = plantStage(after);
  const quick = [...new Set([50, 100, 500, goal.monthlyContribution, goal.requiredMonthlyContribution].map((v) => Math.round(v * 100) / 100))]
    .filter((v) => v > 0).sort((a, b) => a - b).slice(0, 5);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); coinPop(e.currentTarget.querySelector('button[data-submit]')); onSubmit(amount); }}>
      <div className="flex items-end gap-4">
        <span key={stage} className="sprout-in"><Sprite image={scene.plant(stage)} scale={3} /></span>
        <div className="flex-1 min-w-0 pb-1">
          <p className="font-semibold truncate">{goal.name}</p>
          <p className="text-sm text-muted mb-2">
            {Number(amount) > 0 ? <>Vai de {Math.round(goal.progressPct)}% para <strong className="text-content">{Math.round(after)}%</strong> ({PLANT_STAGES[stage].toLowerCase()})</> : <>Faltam {brl(missing)}</>}
          </p>
          <Meter pct={after} tone={after >= 100 ? 'coin' : 'success'} label="Progresso depois do aporte" />
        </div>
      </div>
      <Field label="Valor do aporte (R$)" hint={`Data do aporte: ${formatDate(todayInput())}`}>
        <Input type="number" inputMode="decimal" step="0.01" min="0.01" required placeholder="0,00" className="figure !text-3xl !h-14" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {quick.map((v) => <button key={v} type="button" className="btn num" onClick={() => setAmount(String(v))}>{brl(v)}</button>)}
        {missing > 0 && <button type="button" className="btn" onClick={() => setAmount(missing.toFixed(2))}>Tudo que falta</button>}
      </div>
      <button data-submit className="btn-primary w-[calc(100%-4px)]" disabled={pending}>{pending ? 'Registrando…' : 'Registrar aporte'}</button>
    </form>
  );
}

function GoalEditForm({ goal, pending, resetting, onSubmit, onReset }: {
  goal: Goal;
  pending: boolean;
  resetting: boolean;
  onSubmit: (body: Record<string, unknown>) => void;
  onReset: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [form, setForm] = useState({
    name: goal.name,
    kind: goal.kind,
    targetAmount: String(goal.targetAmount),
    targetDate: goal.targetDate ?? '',
    monthlyContribution: String(goal.monthlyContribution ?? 0),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name: form.name,
          kind: form.kind,
          targetAmount: form.targetAmount,
          targetDate: form.targetDate || null,
          monthlyContribution: form.monthlyContribution || 0,
        });
      }}
    >
      <Field label="Nome da meta">
        <Input required maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="RESERVA_EMERGENCIA">Reserva de emergência</option>
            <option value="VIAGEM">Viagem</option>
            <option value="IMOVEL">Imóvel</option>
            <option value="APOSENTADORIA">Aposentadoria</option>
            <option value="OUTRO">Outro</option>
          </Select>
        </Field>
        <Field label="Valor-alvo (R$)">
          <Input type="number" step="0.01" min="0.01" required value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} />
        </Field>
        <Field label="Prazo (opcional)">
          <Input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
        </Field>
        <Field label="Aporte mensal (R$)">
          <Input type="number" step="0.01" min="0" value={form.monthlyContribution} onChange={(e) => setForm({ ...form, monthlyContribution: e.target.value })} />
        </Field>
      </div>
      <p className="text-sm text-muted">
        Mudar o alvo não apaga os aportes. O aporte mensal fica reservado e é descontado da sobra no planejamento.
      </p>
      <button className="btn-primary w-[calc(100%-4px)]" disabled={pending || resetting}>{pending ? 'Salvando…' : 'Salvar alterações'}</button>

      {goal.saved > 0 && (
        <div className="border-t-2 border-line pt-4">
          {confirmReset ? (
            <div className="space-y-3">
              <p>Zerar apaga os {brl(goal.saved)} já aportados nesta meta. Não dá para desfazer.</p>
              <div className="flex gap-2">
                <button type="button" className="btn" onClick={() => setConfirmReset(false)}>Manter aportes</button>
                <button type="button" className="btn-danger" disabled={resetting || pending} onClick={onReset}>{resetting ? 'Zerando…' : 'Zerar meta'}</button>
              </div>
            </div>
          ) : (
            <button type="button" className="link !text-danger" onClick={() => setConfirmReset(true)}>Zerar e recomeçar do plantio</button>
          )}
        </div>
      )}
    </form>
  );
}

function Simulator() {
  const [sim, setSim] = useState({ initial: 10000, monthly: 1000, rate: 10, years: 10, inflation: 4 });
  // arrastar o controle não dispara uma consulta por pixel
  const [applied, setApplied] = useState(sim);
  useEffect(() => {
    const timer = window.setTimeout(() => setApplied(sim), 250);
    return () => window.clearTimeout(timer);
  }, [sim]);

  const simulation = useQuery({
    queryKey: ['sim', applied],
    queryFn: () => goalsApi.simulate({
      initialAmount: String(applied.initial), monthlyContribution: String(applied.monthly),
      annualRate: String(applied.rate), years: Math.max(1, Math.round(applied.years)), annualInflation: String(applied.inflation),
    }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const data = simulation.data;
  const series = useMemo(() => {
    const points = data?.series ?? [];
    const step = Math.max(1, Math.ceil(points.length / 60));
    return points.filter((_, i) => i % step === 0 || i === points.length - 1);
  }, [data]);

  const LINES = [
    { key: 'balance', label: 'Saldo', color: 'var(--c1)', total: data?.finalBalance },
    { key: 'realBalance', label: 'Saldo em valor de hoje', color: 'var(--c2)', total: data?.finalRealBalance },
    { key: 'invested', label: 'O que você aportou', color: 'var(--c6)', total: data?.totalInvested },
  ];

  return (
    <Card title="E se eu guardar todo mês?">
      <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-3">
          <Slider editable label="Começando com (R$)" value={sim.initial} min={0} max={100000} step={500} format={brl} onChange={(initial) => setSim({ ...sim, initial })} />
          <Slider editable label="Aporte por mês (R$)" value={sim.monthly} min={0} max={10000} step={50} format={brl} onChange={(monthly) => setSim({ ...sim, monthly })} />
          <Slider editable label="Anos" value={sim.years} min={1} max={40} step={1} format={(v) => `${v} anos`} onChange={(years) => setSim({ ...sim, years })} />
          <Slider editable label="Rendimento ao ano (%)" value={sim.rate} min={0} max={20} step={0.5} format={(v) => `${v}%`} onChange={(rate) => setSim({ ...sim, rate })} />
          <Slider editable label="Inflação ao ano (%)" value={sim.inflation} min={0} max={15} step={0.5} format={(v) => `${v}%`} onChange={(inflation) => setSim({ ...sim, inflation })} />
        </div>
        <div className="min-w-0">
          {simulation.isError ? <ErrorState onRetry={() => void simulation.refetch()} /> : !data ? <Skeleton className="h-72" /> : (
            <>
              <dl className="grid sm:grid-cols-3 gap-x-6 gap-y-3 mb-5">
                {LINES.map((l) => (
                  <div key={l.key}>
                    <dt className="flex items-center gap-2 text-sm text-muted"><span className="h-1 w-4" style={{ background: l.color }} aria-hidden />{l.label}</dt>
                    <dd className="figure text-2xl">{brl(l.total ?? 0)}</dd>
                  </div>
                ))}
              </dl>
              <div className="h-64" role="img" aria-label={`Em ${applied.years} anos o saldo chega a ${brl(data.finalBalance)}, com ${brl(data.totalInvested)} aportados.`}>
                <Suspense fallback={<Skeleton className="h-full" />}>
                  <SimulatorChart series={series} lines={LINES} years={applied.years} />
                </Suspense>
              </div>
              <p className="text-sm text-muted mt-2">Simulação com juros compostos. Rendimento passado não garante resultado futuro.</p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
