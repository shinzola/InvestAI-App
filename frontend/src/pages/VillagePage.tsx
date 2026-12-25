import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { analyticsApi, planningApi } from '../services/endpoints';
import { Card } from '../components/ui/Card';
import { brl } from '../components/ui/Form';
import { Icon } from '../components/pixel/Sprite';
import { Village } from '../components/pixel/Village';
import { useAssistant } from '../components/assistant/AssistantContext';
import { useGame } from '../hooks/useGame';
import { useExperience } from '../hooks/useExperience';
import { currentMonth, monthName } from '../lib/month';

/** A vila mostra cada módulo como uma construção; missões e conquistas ficam aqui. */
export function VillagePage() {
  const { year, month } = currentMonth();
  const { ask } = useAssistant();
  const game = useGame();
  const { isAdvanced } = useExperience();
  const health = useQuery({ queryKey: ['health', year, month], queryFn: () => analyticsApi.health(year, month).then((r) => r.data) });
  const breakdown = useQuery({ queryKey: ['breakdown', year, month], queryFn: () => analyticsApi.breakdown(year, month).then((r) => r.data) });
  const planning = useQuery({ queryKey: ['planning-summary', year, month], queryFn: () => planningApi.summary(year, month).then((r) => r.data) });

  const b = breakdown.data;
  const p = planning.data;
  const missions = game.missions.filter((m) => isAdvanced || !['goal', 'invest'].includes(m.id));
  const nextMission = missions.find((m) => !m.done);
  const doneMissions = missions.filter((m) => m.done).length;
  const unlocked = game.badges.filter((x) => x.unlocked).length;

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
          <h1 className="display text-3xl sm:text-4xl">Vila e missões</h1>
          <p className="text-sm sm:text-base first-letter:uppercase">
            {monthName({ year, month })}
          </p>
        </Village>
      </section>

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
    </div>
  );
}
