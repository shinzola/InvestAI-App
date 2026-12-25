import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logout, Menu, Moon, Plus, Sun } from 'pixelarticons/react';
import { useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { planningApi } from '../../services/endpoints';
import { currentMonth } from '../../lib/month';
import { ErrorBoundary } from '../ErrorBoundary';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useGame } from '../../hooks/useGame';
import { useExperience } from '../../hooks/useExperience';
import { usePlan } from '../../hooks/usePlan';
import { AssistantProvider, useAssistant } from '../assistant/AssistantContext';
import { Icon } from '../pixel/Sprite';
import { useToast } from '../ui/Toast';
import { brl, useDialog } from '../ui/Form';
import { IdleGuard } from './IdleGuard';
import { TermsNotice } from './TermsNotice';
import { NAV, NAV_GROUPS, type NavItem } from './nav';
import { QuickLauncher } from './QuickLauncher';

const TABS = ['/app', '/app/transactions', '/app/planning'];

export function AppShell() {
  return (
    <AssistantProvider>
      <IdleGuard />
      <Shell />
    </AssistantProvider>
  );
}

function Shell() {
  const { profile, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { isAdvanced } = useExperience();
  const { plan, isPro } = usePlan();
  const { pathname } = useLocation();
  const { ask } = useAssistant();
  const [launcher, setLauncher] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeLauncher = useCallback(() => setLauncher(false), []);
  useDialog(menuRef, menu, () => setMenu(false));

  // No modo básico a navegação fica restrita ao controle de gastos.
  const nav = NAV.filter((item) => !item.advancedOnly || isAdvanced);
  const tabs = nav.filter((n) => TABS.includes(n.to));

  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLauncher((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-dvh">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-2 focus:left-2 focus:bg-card focus:p-3">
        Pular para o conteúdo
      </a>

      {/* Barra lateral */}
      <aside className="rail hidden md:flex flex-col shrink-0 sticky top-0 h-dvh" style={{ width: 'var(--rail-w)' }}>
        <Link to="/app" className="flex items-center gap-3 px-5" style={{ height: 'var(--header-h)' }}>
          <Icon name="logo" size={32} />
          <span className="display text-2xl text-white">InvestIA</span>
        </Link>
        <RailBalance />
        <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
          <NavGroups nav={nav} />
        </nav>
        <div className="px-3 py-3 border-t-2 border-white/10">
          <Link to="/app/settings?aba=plano" className="rail-item py-1">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-white">{profile?.fullName ?? 'Minha conta'}</span>
              <span className="block text-sm font-normal">Plano {isPro ? plan?.label ?? 'Pro' : 'Gratuito'}</span>
            </span>
          </Link>
          <button type="button" className="rail-item w-full" onClick={logout}><Logout aria-hidden /> Sair</button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header
          className="sticky top-0 z-30 bg-card border-b-2 border-line flex items-center gap-2 px-3 md:px-6"
          style={{ height: 'var(--header-h)' }}
        >
          <Link to="/app" className="md:hidden shrink-0" aria-label="InvestIA, ir para o painel"><Icon name="logo" size={32} /></Link>
          <LevelHud />
          <div className="flex-1" />
          <button
            type="button"
            className="btn-quiet !px-2"
            onClick={toggle}
            aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
            title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
          >
            {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </button>
          <button type="button" className="btn max-sm:!px-2" onClick={() => ask()} aria-label="Abrir o assistente">
            <Icon name="robot" size={24} /> <span className="hidden lg:inline">Assistente</span>
          </button>
          <button type="button" className="btn-primary max-md:!hidden" onClick={() => setLauncher(true)} title="Lançar (Ctrl+K)">
            <Plus aria-hidden /> Lançar
            <kbd className="hidden lg:inline text-xs font-semibold">Ctrl K</kbd>
          </button>
        </header>

        <main id="conteudo" className="flex-1 w-full max-w-[1240px] mx-auto p-3 sm:p-5 md:p-6 pb-28 md:pb-12">
          <TermsNotice />
          <ErrorBoundary key={pathname}><Outlet /></ErrorBoundary>
        </main>
      </div>

      {/* Barra inferior no celular */}
      <nav aria-label="Principal" className="rail md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 items-stretch pb-[env(safe-area-inset-bottom)]">
        {tabs.slice(0, 2).map((item) => <Tab key={item.to} item={item} />)}
        <button type="button" onClick={() => setLauncher(true)} className="flex flex-col items-center justify-end gap-1 pb-2 text-xs font-semibold text-white">
          <span className="btn-primary !px-3 -mt-5"><Plus aria-hidden /></span>
          Lançar
        </button>
        {tabs.slice(2).map((item) => <Tab key={item.to} item={item} />)}
        <button type="button" onClick={() => setMenu(true)} aria-expanded={menu} className="flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-semibold">
          <Menu width={32} height={32} aria-hidden /> Mais
        </button>
      </nav>

      {menu && (
        <div className="overlay md:hidden flex items-end" onMouseDown={(e) => { if (e.target === e.currentTarget) setMenu(false); }}>
          <div ref={menuRef} role="dialog" aria-modal="true" aria-label="Menu" tabIndex={-1} className="rail modal-in w-full max-h-[85dvh] overflow-y-auto p-4 space-y-5 outline-none">
            <nav aria-label="Todas as páginas" className="space-y-5"><NavGroups nav={nav} /></nav>
            <div className="border-t-2 border-white/10 pt-3">
              <button type="button" className="rail-item w-full" onClick={logout}><Logout aria-hidden /> Sair</button>
            </div>
          </div>
        </div>
      )}

      <QuickLauncher open={launcher} onClose={closeLauncher} />
    </div>
  );
}

/** Saldo do mês corrente, depois de todo o planejamento, à vista em qualquer página. */
function RailBalance() {
  const { year, month } = currentMonth();
  const { data } = useQuery({
    queryKey: ['planning-summary', year, month],
    queryFn: () => planningApi.summary(year, month).then((r) => r.data),
  });
  return (
    <Link to="/app" className="mx-3 mb-2 px-3 py-2 block hover:brightness-125" style={{ background: 'var(--rail-2)' }} title="Depois de todo o planejamento do mês">
      <span className="block text-sm">Saldo total</span>
      <span className="figure text-2xl text-white">{data ? brl(data.totalBalance) : '…'}</span>
    </Link>
  );
}

function NavGroups({ nav }: { nav: NavItem[] }) {
  return (
    <>
      {NAV_GROUPS.map((group) => {
        const items = nav.filter((n) => n.group === group.id);
        if (!items.length) return null;
        return (
          <div key={group.id}>
            <p className="px-3 pb-1 text-sm">{group.label}</p>
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/app'} className="rail-item">
                <Icon name={item.icon} size={24} />
                {item.label}
              </NavLink>
            ))}
          </div>
        );
      })}
    </>
  );
}

function Tab({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/app'}
      className={({ isActive }) => clsx('flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-semibold min-w-0', isActive && 'bg-coin text-coin-ink')}
    >
      <Icon name={item.icon} size={32} />
      <span className="max-w-full truncate">{item.label === 'Planejamento' ? 'Planejar' : item.label}</span>
    </NavLink>
  );
}

/** Nível, XP e sequência: sempre visíveis, como o placar de um jogo. */
function LevelHud() {
  const { level, xp, streak, loading } = useGame();
  const { notify } = useToast();
  const previous = useRef<number | null>(null);

  useEffect(() => {
    if (loading) return;
    if (previous.current !== null && level.level > previous.current) {
      notify('info', `Nível ${level.level}: agora você é ${level.title}`);
    }
    previous.current = level.level;
  }, [level.level, level.title, loading, notify]);

  const filled = Math.round(level.progressPct / 10);
  return (
    <Link
      to="/app/village"
      className="flex items-center gap-3 min-w-0"
      title={`${xp} XP no total. Faltam ${level.xpForNext - level.xpIntoLevel} XP para o nível ${level.level + 1}.`}
    >
      <Icon name="star" size={32} className="hidden sm:block" />
      <div className="min-w-0">
        <p className="text-sm leading-tight truncate">
          <strong>Nível {level.level}</strong> <span className="hidden lg:inline">{level.title}</span>
          <span className="num text-muted"> {level.xpIntoLevel}/{level.xpForNext} XP</span>
        </p>
        <div className="mt-1 flex gap-[2px] w-32 sm:w-40" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="h-2 flex-1" style={{ background: i < filled ? 'var(--coin-lo)' : 'var(--line)' }} />
          ))}
        </div>
      </div>
      {streak > 0 && (
        <span className="flex items-center gap-1 figure text-xl" title={`${streak} ${streak === 1 ? 'dia' : 'dias seguidos'} com lançamento`}>
          <Icon name="flame" size={24} /> {streak}<span className="sr-only"> dias de sequência</span>
        </span>
      )}
    </Link>
  );
}
