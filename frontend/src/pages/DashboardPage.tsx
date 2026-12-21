import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { aiApi, analyticsApi, planningApi } from '../services/endpoints';
import { problemDetailMessage } from '../services/api';
import { Card, EmptyState, ErrorState, Figures, Skeleton, SkeletonRows } from '../components/ui/Card';
import { brl, Money } from '../components/ui/Form';
import { Meter } from '../components/ui/Progress';
import { useToast } from '../components/ui/Toast';
import { Icon } from '../components/pixel/Sprite';
import { Village } from '../components/pixel/Village';
import { MonthFlow } from '../components/MonthFlow';
import { useAssistant } from '../components/assistant/AssistantContext';
import { useGame } from '../hooks/useGame';
import { useExperience } from '../hooks/useExperience';
import { useAuth } from '../contexts/AuthContext';
import { coinPop } from '../lib/coinPop';
import { formatDate, todayInput } from '../utils/format';
import { assetTypeLabel } from '../lib/labels';

/** Peso máximo de cada critério, igual ao HealthScoreService. */
const SCORE_PARTS: Record<string, { label: string; max: number }> = {
  poupanca: { label: 'Poupança', max: 30 },
  reserva: { label: 'Reserva', max: 20 },
  diversificacao: { label: 'Diversificação', max: 15 },
  adesaoOrcamento: { label: 'Adesão ao planejamento', max: 15 },
};

const CLASSIFICATION: Record<string, { label: string; tag: string }> = {
  SAUDAVEL: { label: 'Saudável', tag: 'tag-success' },
  ATENCAO: { label: 'Atenção', tag: 'tag-warning' },
  CRITICO: { label: 'Crítico', tag: 'tag-danger' },
};

const greeting = (hour: number) => (hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite');

export function DashboardPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const qc = useQueryClient();
  const { notify } = useToast();
  const { profile } = useAuth();
  const { ask } = useAssistant();
  const game = useGame();
  const { isAdvanced } = useExperience();

  const summary = useQuery({
    queryKey: ['summary', year, month],
    queryFn: () => analyticsApi.summary(year, month).then((r) => r.data),
  });
  const health = useQuery({
    queryKey: ['health', year, month],
    queryFn: () => analyticsApi.health(year, month).then((r) => r.data),
  });
  const insights = useQuery({ queryKey: ['insights'], queryFn: () => aiApi.insights().then((r) => r.data) });
  const breakdown = useQuery({
    queryKey: ['breakdown', year, month],
    queryFn: () => analyticsApi.breakdown(year, month).then((r) => r.data),
  });
  const planning = useQuery({
    queryKey: ['planning-summary', year, month],
    queryFn: () => planningApi.summary(year, month).then((r) => r.data),
  });
  const bills = useQuery({
    queryKey: ['planning', year, month],
    queryFn: () => planningApi.list(year, month).then((r) => r.data),
  });

  const pay = useMutation({
    mutationFn: (id: string) => planningApi.togglePaid(id),
    onSuccess: () => { notify('success', 'Conta paga'); void qc.invalidateQueries(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const s = summary.data;
  const b = breakdown.data;
  const p = planning.data;
  const firstName = profile?.fullName?.split(' ')[0];
  const nextMission = game.missions.find((m) => !m.done && (isAdvanced || !['goal', 'invest'].includes(m.id)));
  const missions = game.missions.filter((m) => isAdvanced || !['goal', 'invest'].includes(m.id));
  const doneMissions = missions.filter((m) => m.done).length;
  const unlocked = game.badges.filter((x) => x.unlocked).length;
  const today = todayInput();
  const upcoming = (bills.data ?? []).filter((x) => x.status === 'PLANNED').sort((x, y) => x.dueDate.localeCompare(y.dueDate));

  return (
    <div className="space-y-5">
      <section className="frame" style={{ '--frame': '#1b2a41' } as React.CSSProperties} aria-label="Sua vila">
        <Village
          health={health.data?.score ?? 80}
          planning={{
            title: 'Planejamento',
            value: !p ? '…' : p.count === 0 ? 'Nada previsto' : p.pending > 0 ? `${brl(p.pending)} a pagar` : 'Tudo pago',
            to: '/app/planning',
            allPaid: Boolean(p && p.count > 0 && p.pending <= 0),
            hasPending: Boolean(p && p.pending > 0),
          }}
          income={{ title: 'Entradas', value: p ? brl(p.monthIncome) : '…', to: '/app/transactions' }}
          goals={isAdvanced ? {
            title: 'Metas',
            value: !b ? '…' : b.goals.length ? `${brl(b.goalsSaved)} guardados` : 'Plante a primeira',
            to: b && b.goals.length === 0 ? '/app/goals?novo=1' : '/app/goals',
            plants: b?.goals ?? [],
          } : undefined}
          portfolio={isAdvanced ? {
            title: 'Carteira',
            value: !b ? '…' : b.portfolioValue > 0 ? brl(b.portfolioValue) : 'Sem ativos',
            to: '/app/portfolio',
            floors: b?.portfolio.length ?? 1,
          } : undefined}
          locked={isAdvanced ? undefined : { title: 'Metas e carteira', value: 'Ativar modo avançado', to: '/app/settings?aba=perfil' }}
          onRobot={() => ask()}
          bubble={nextMission
            ? <Link to={nextMission.to ?? '/app'} className="font-semibold">{nextMission.label} <span className="text-accent whitespace-nowrap">+{nextMission.xp} XP</span></Link>
            : !game.loading && <span className="font-semibold">Missões concluídas. Quer lançar algo? É só me pedir.</span>}
        >
          <h1 className="display text-3xl sm:text-4xl">{greeting(now.getHours())}{firstName ? `, ${firstName}` : ''}</h1>
          <p className="text-sm sm:text-base first-letter:uppercase">
            {now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </Village>
      </section>

      {summary.isError ? <Card><ErrorState onRetry={() => void qc.refetchQueries({ type: 'active' })} /></Card> : (
        <Figures
          items={[
            { label: 'Receitas do mês', value: brl(s?.income ?? 0) },
            { label: 'Despesas do mês', value: brl(s?.expense ?? 0) },
            { label: 'Saldo do mês', value: brl(s?.balance ?? 0), tone: (s?.balance ?? 0) < 0 ? 'negative' : (s?.balance ?? 0) > 0 ? 'positive' : undefined },
            isAdvanced
              ? { label: 'Patrimônio', value: brl(s?.netWorth ?? 0), hint: `Carteira: ${brl(s?.portfolioValue ?? 0)}` }
              : { label: 'Ainda a pagar', value: brl(p?.pending ?? 0), hint: `Previsto: ${brl(p?.total ?? 0)}` },
          ]}
        />
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          title="Para onde vai o dinheiro do mês"
          className="lg:col-span-2"
          action={<Link to="/app/planning" className="link text-sm">Abrir planejamento</Link>}
        >
          {p ? <MonthFlow summary={p} showGoals={isAdvanced} /> : <Skeleton className="h-36" />}
        </Card>

        <Card
          title="Saúde financeira"
          action={health.data && (
            <span className={CLASSIFICATION[health.data.classification]?.tag ?? 'tag'}>
              {CLASSIFICATION[health.data.classification]?.label ?? health.data.classification}
            </span>
          )}
        >
          {health.data ? (
            <div className="space-y-3">
              <p><span className="figure text-5xl">{health.data.score}</span> <span className="text-muted">de 100</span></p>
              {Object.entries(health.data.breakdown).map(([key, points]) => {
                const part = SCORE_PARTS[key];
                return (
                  <div key={key}>
                    <p className="flex justify-between text-sm mb-1">
                      <span>{part?.label ?? key}</span>
                      <span className="num text-muted">{points}{part ? ` de ${part.max}` : ''}</span>
                    </p>
                    {part && <Meter pct={(points / part.max) * 100} blocks={10} label={part.label} tone={points / part.max >= 0.7 ? 'success' : 'warning'} />}
                  </div>
                );
              })}
            </div>
          ) : <Skeleton className="h-44" />}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Próximas contas" action={<Link to="/app/planning?novo=1" className="link text-sm">Novo gasto</Link>}>
          {bills.isLoading ? <SkeletonRows /> : upcoming.length === 0 ? (
            <EmptyState
              icon="calendar"
              title={bills.data?.length ? 'Tudo pago neste mês' : 'Nenhuma conta planejada'}
              subtitle={bills.data?.length ? undefined : 'Planeje aluguel, internet e mercado para saber quanto sobra.'}
            />
          ) : (
            <>
              <ul className="divide-y divide-line">
                {upcoming.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-2.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked="false"
                      aria-label={`Marcar ${item.description} como pago`}
                      title="Marcar como pago"
                      className="check"
                      disabled={pay.isPending}
                      onClick={(e) => { coinPop(e.currentTarget); pay.mutate(item.id); }}
                    >
                      <Check width={20} height={20} aria-hidden />
                    </button>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{item.description}</span>
                      <span className={clsx('text-sm', item.dueDate < today ? 'text-danger font-semibold' : 'text-muted')}>
                        {item.dueDate < today ? 'Venceu em' : item.dueDate === today ? 'Vence hoje,' : 'Vence em'} {formatDate(item.dueDate)}
                      </span>
                    </span>
                    <Money value={item.amount} className="font-semibold" />
                  </li>
                ))}
              </ul>
              {upcoming.length > 5 && <Link to="/app/planning" className="link text-sm inline-block mt-3">Ver as outras {upcoming.length - 5}</Link>}
            </>
          )}
        </Card>

        <Card title="Missões" action={<span className="num text-sm text-muted">{doneMissions} de {missions.length} feitas</span>}>
          <ul className="space-y-1">
            {missions.map((m) => (
              <li key={m.id}>
                <Link to={`${m.to ?? '/app'}${m.done ? '' : '?novo=1'}`} className="group flex items-center gap-3 px-2 py-2.5 hover:bg-card-2">
                  <Icon name={m.done ? 'coin' : 'chest'} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{m.label}</span>
                    <span className="block text-sm text-muted">{m.description}</span>
                  </span>
                  {m.done
                    ? <span className="tag-success"><Check width={16} height={16} aria-hidden /> Feita</span>
                    : <><span className="tag-warning num">+{m.xp} XP</span><ArrowRight width={20} height={20} aria-hidden className="text-muted" /></>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {isAdvanced && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Metas" action={<Link to="/app/goals" className="link text-sm">Abrir metas</Link>}>
            {!b ? <SkeletonRows /> : b.goals.length === 0 ? (
              <EmptyState icon="sprout" title="Nenhuma meta plantada" subtitle="Cada meta vira uma planta que cresce com os aportes." action={<Link to="/app/goals?novo=1" className="btn">Escolher metas</Link>} />
            ) : (
              <ul className="space-y-4">
                {b.goals.slice(0, 4).map((g) => (
                  <li key={g.id}>
                    <p className="flex justify-between gap-3 mb-1">
                      <span className="truncate font-semibold">{g.name}</span>
                      <span className="num text-sm text-muted shrink-0">{brl(g.saved)} de {brl(g.targetAmount)}</span>
                    </p>
                    <Meter pct={g.progressPct} tone={g.progressPct >= 100 ? 'coin' : 'success'} label={`Progresso de ${g.name}`} />
                    <p className="text-sm text-muted mt-1">Aportado no mês: {brl(g.contributedThisMonth)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Carteira" action={<Link to="/app/portfolio" className="link text-sm">Abrir carteira</Link>}>
            {!b ? <SkeletonRows /> : b.portfolio.length === 0 ? (
              <EmptyState icon="chart" title="Carteira vazia" subtitle="Registre uma operação para ver a alocação." action={<Link to="/app/portfolio?novo=1" className="btn">Registrar operação</Link>} />
            ) : (
              <ul className="space-y-4">
                {b.portfolio.slice(0, 5).map((x) => (
                  <li key={x.label}>
                    <p className="flex justify-between gap-3 mb-1">
                      <span className="truncate font-semibold">{assetTypeLabel(x.label)}</span>
                      <span className="num text-sm text-muted shrink-0">{brl(x.value)} ({x.pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)</span>
                    </p>
                    <Meter pct={x.pct} label={`Participação de ${assetTypeLabel(x.label)}`} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Card title="Conquistas" action={<span className="num text-sm text-muted">{unlocked} de {game.badges.length}</span>}>
        <ul className="grid gap-x-4 gap-y-5 grid-cols-3 sm:grid-cols-5 lg:grid-cols-9">
          {game.badges.map((badge) => (
            <li key={badge.id} className="flex flex-col items-center text-center" title={badge.description}>
              <Icon name={badge.icon} size={48} className={clsx(!badge.unlocked && 'brightness-0 opacity-25 dark:invert')} />
              <span className={clsx('mt-2 text-sm font-semibold leading-tight', !badge.unlocked && 'text-muted')}>{badge.label}</span>
              <span className="text-[0.8125rem] text-muted leading-tight mt-0.5">{badge.description}</span>
            </li>
          ))}
        </ul>
      </Card>

      {Boolean(insights.data?.length) && (
        <Card title="Observações do assistente" action={<button type="button" className="link text-sm" onClick={() => ask()}>Conversar</button>}>
          <ul className="space-y-3">
            {insights.data!.slice(0, 3).map((i, idx) => (
              <li key={idx} className="flex gap-3">
                <Icon name="robot" size={32} />
                <div>
                  <p className="max-w-[70ch]">{i.answer}</p>
                  <p className="text-sm text-muted">{formatDate(i.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
