import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, ChevronLeft, ChevronRight } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { aiApi, analyticsApi, planningApi } from '../services/endpoints';
import { problemDetailMessage } from '../services/api';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, SkeletonRows } from '../components/ui/Card';
import { brl, Money, Segments } from '../components/ui/Form';
import { Meter } from '../components/ui/Progress';
import { useToast } from '../components/ui/Toast';
import { Icon } from '../components/pixel/Sprite';
import { BalanceBridge } from '../components/dashboard/BalanceBridge';
import { BalanceLine, ChartFrame, GroupedBars } from '../components/dashboard/ChartFrame';
import { Explorer } from '../components/dashboard/Explorer';
import { useAssistant } from '../components/assistant/AssistantContext';
import { useGame } from '../hooks/useGame';
import { useExperience } from '../hooks/useExperience';
import { useAuth } from '../contexts/AuthContext';
import { coinPop } from '../lib/coinPop';
import { currentMonth, monthName, monthShort, sameMonth, shiftMonth } from '../lib/month';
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

const FLOW = [
  { key: 'income', label: 'Entradas', color: 'var(--c1)' },
  { key: 'expense', label: 'Gastos', color: 'var(--c2)' },
];
const BALANCE = { key: 'totalBalance', label: 'Saldo total', color: 'var(--c5)' };

export function DashboardPage() {
  const [cursor, setCursor] = useState(currentMonth);
  const [span, setSpan] = useState<'6' | '12'>('6');
  const { year, month } = cursor;
  const isCurrent = sameMonth(cursor, currentMonth());
  const qc = useQueryClient();
  const { notify } = useToast();
  const { profile } = useAuth();
  const { ask } = useAssistant();
  const game = useGame();
  const { isAdvanced } = useExperience();

  const planning = useQuery({
    queryKey: ['planning-summary', year, month],
    queryFn: () => planningApi.summary(year, month).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const monthly = useQuery({
    queryKey: ['planning-monthly', year, month, span],
    queryFn: () => planningApi.monthly(year, month, Number(span)).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const health = useQuery({
    queryKey: ['health', year, month],
    queryFn: () => analyticsApi.health(year, month).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const breakdown = useQuery({
    queryKey: ['breakdown', year, month],
    queryFn: () => analyticsApi.breakdown(year, month).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const bills = useQuery({
    queryKey: ['planning', year, month],
    queryFn: () => planningApi.list(year, month).then((r) => r.data),
  });
  const insights = useQuery({ queryKey: ['insights'], queryFn: () => aiApi.insights().then((r) => r.data) });

  const pay = useMutation({
    mutationFn: (id: string) => planningApi.togglePaid(id),
    onSuccess: () => { notify('success', 'Conta paga'); void qc.invalidateQueries(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const b = breakdown.data;
  const p = planning.data;
  const firstName = profile?.fullName?.split(' ')[0];
  const nextMission = game.missions.find((m) => !m.done && (isAdvanced || !['goal', 'invest'].includes(m.id)));
  const today = todayInput();
  const upcoming = (bills.data ?? []).filter((x) => x.status === 'PLANNED').sort((x, y) => x.dueDate.localeCompare(y.dueDate));
  const points = monthly.data ?? [];
  const evolution = points.map((x) => ({
    label: monthShort(x), title: monthName(x), income: x.income, expense: x.expense, totalBalance: x.totalBalance,
  }));

  return (
    <div className="space-y-5">
      <PageHeader title={`${greeting(new Date().getHours())}${firstName ? `, ${firstName}` : ''}`}>
        <div className="flex items-center gap-1" role="group" aria-label="Mês do painel">
          {!isCurrent && <button type="button" className="btn-quiet" onClick={() => setCursor(currentMonth())}>Mês atual</button>}
          <button type="button" className="btn !px-2" aria-label="Mês anterior" onClick={() => setCursor(shiftMonth(cursor, -1))}><ChevronLeft aria-hidden /></button>
          <span className="min-w-40 text-center font-semibold first-letter:uppercase" aria-live="polite">{monthName(cursor)}</span>
          <button type="button" className="btn !px-2" aria-label="Próximo mês" onClick={() => setCursor(shiftMonth(cursor, 1))}><ChevronRight aria-hidden /></button>
        </div>
      </PageHeader>

      {nextMission && !game.loading && (
        <Link to={`${nextMission.to ?? '/app/village'}?novo=1`} className="panel flex items-center gap-3 hover:brightness-105">
          <Icon name="chest" size={32} />
          <span className="flex-1 min-w-0"><span className="text-muted">Próxima missão:</span> <strong>{nextMission.label}</strong></span>
          <span className="tag-warning num">+{nextMission.xp} XP</span>
          <ArrowRight width={20} height={20} aria-hidden className="text-muted" />
        </Link>
      )}

      <section className={clsx('card grid gap-x-8 gap-y-5 lg:grid-cols-[17rem_minmax(0,1fr)]', planning.isPlaceholderData && 'opacity-60')} aria-label="Saldo total">
        {planning.isError ? <div className="lg:col-span-2"><ErrorState onRetry={() => void planning.refetch()} /></div> : !p ? <Skeleton className="h-56 lg:col-span-2" /> : (
          <>
            <div>
              <h2 className="card-title">Saldo total</h2>
              <p className={clsx('figure text-5xl mt-2 break-words', p.totalBalance < 0 && 'text-danger')}>{brl(p.totalBalance)}</p>
              <p className="text-muted mt-2">Depois de todo o planejamento de {monthName(cursor)}, pago ou não.</p>
              <p className="mt-4">
                {p.count === 0 ? 'Nenhum gasto planejado neste mês.' : p.pending > 0
                  ? <><strong className="num">{brl(p.pending)}</strong> ainda a pagar. {p.paidCount} de {p.count} {p.count === 1 ? 'conta paga' : 'contas pagas'}.</>
                  : 'Todas as contas do mês estão pagas.'}
              </p>
              {p.overdue > 0 && <p className="mt-2 text-danger font-semibold">{brl(p.overdue)} de meses anteriores continuam em aberto.</p>}
              {p.totalBalance < 0 && <p className="mt-2 text-danger font-semibold">Falta dinheiro para cobrir o que está planejado.</p>}
              <Link to="/app/planning" className="link inline-block mt-4">Abrir planejamento</Link>
            </div>
            <BalanceBridge summary={p} />
          </>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="evolucao">
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
          <h2 id="evolucao" className="display text-3xl">Evolução mensal</h2>
          <Segments label="Meses da evolução" value={span} onChange={setSpan} options={[{ value: '6', label: '6 meses' }, { value: '12', label: '12 meses' }]} />
        </div>
        {monthly.isError ? <Card><ErrorState onRetry={() => void monthly.refetch()} /></Card>
        : monthly.data && points.every((x) => !x.income && !x.expense && !x.totalBalance) ? (
          <Card>
            <EmptyState
              icon="chart"
              title="Os gráficos começam com o primeiro lançamento"
              subtitle="Registre o salário e planeje as contas do mês para ver a evolução."
              action={<Link to="/app/transactions?novo=1" className="btn">Registrar entrada</Link>}
            />
          </Card>
        ) : (
          <div className={clsx('grid gap-5 lg:grid-cols-2', monthly.isPlaceholderData && 'opacity-60')}>
            <Card title="Entradas e gastos">
              {!monthly.data ? <Skeleton className="h-60" /> : (
                <ChartFrame label="entradas e gastos por mês" column="Mês" data={evolution} series={FLOW}>
                  <GroupedBars data={evolution} series={FLOW} onSelect={(i) => points[i] && setCursor({ year: points[i].year, month: points[i].month })} />
                </ChartFrame>
              )}
              <p className="text-sm text-muted mt-2">Clique em um mês para abrir o painel dele.</p>
            </Card>
            <Card title="Saldo total por mês">
              {!monthly.data ? <Skeleton className="h-60" /> : (
                <ChartFrame label="saldo total por mês" column="Mês" data={evolution} series={[BALANCE]}>
                  <BalanceLine data={evolution} series={BALANCE} />
                </ChartFrame>
              )}
            </Card>
          </div>
        )}
      </section>

      <Explorer cursor={cursor} />

      <div className="grid gap-5 lg:grid-cols-2 pt-3">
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
