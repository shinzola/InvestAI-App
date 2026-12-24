import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Lock, Moon, Sun } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { Icon, Sprite } from '../components/pixel/Sprite';
import { Village } from '../components/pixel/Village';
import { brl, Slider } from '../components/ui/Form';
import { scene } from '../lib/pixel/scene';
import type { IconName } from '../lib/pixel/icons';

/* ------------------------------------------------------------------ */
/* Conteúdo                                                            */
/* ------------------------------------------------------------------ */

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'calendar', title: 'Planejamento do mês', text: 'Gastos fixos e individuais num calendário. Marque o que já pagou e veja a sobra para aportar.' },
  { icon: 'chest', title: 'Cartão sem susto', text: 'Fechamento e vencimento da fatura, limite consumido e liberado automaticamente ao quitar.' },
  { icon: 'sprout', title: 'Metas que conversam com o plano', text: 'O aporte na reserva entra no planejamento como gasto. O dinheiro não some do cálculo.' },
  { icon: 'robot', title: 'Assistente de verdade', text: 'Peça em português: ele registra, planeja e aporta. Anexe a fatura e ele lê os lançamentos.' },
  { icon: 'chart', title: 'Carteira e proventos', text: 'Posições, alocação por classe e dividendos recebidos, com o que falta para viver de renda.' },
  { icon: 'scroll', title: 'Relatórios em CSV e PDF', text: 'Exporte os gastos do mês para planilha ou PDF e leve para o contador.' },
];

const PLANS = [
  {
    id: 'free', name: 'Gratuito', price: 'R$ 0', period: 'para sempre', note: 'Comece sem cartão', cta: 'Criar conta grátis', icon: 'coin' as IconName,
    features: ['Até 3 contas e 3 metas', 'Planejamento e entradas ilimitados', 'Relatórios em CSV', 'Assistente no modo local'],
    missing: ['Assistente com IA na nuvem', 'Relatórios em PDF', 'Leitura de faturas por IA'],
  },
  {
    id: 'pro', name: 'Pro', price: 'R$ 29,90', period: 'por mês', note: 'Mais escolhido', cta: 'Assinar o Pro', icon: 'coins' as IconName,
    features: ['Contas e metas ilimitadas', 'Assistente com IA (300 mil tokens por mês)', 'Leitura de faturas em PDF', 'Relatórios em CSV e PDF', 'Suporte por e-mail'],
    missing: [],
  },
  {
    id: 'annual', name: 'Pro anual', price: 'R$ 299', period: 'por ano, 2 meses grátis', note: 'Economize 17%', cta: 'Assinar o anual', icon: 'gem' as IconName,
    features: ['Tudo do Pro', 'Cobrança única anual', 'Prioridade em novidades'],
    missing: [],
  },
];

const FAQ = [
  { q: 'Preciso conectar minha conta do banco?', a: 'Não. Você lança o que quiser à mão ou pede ao assistente. A integração com Open Finance está no roteiro, mas nada é obrigatório.' },
  { q: 'Como funciona o pagamento?', a: 'A assinatura é mensal ou anual, cobrada no cartão de crédito. Você pode cancelar a qualquer momento e o acesso continua até o fim do período pago.' },
  { q: 'Qual a diferença entre o modo básico e o avançado?', a: 'O básico é para quem quer só controlar os gastos: entradas, planejamento e relatórios. O avançado acrescenta metas, carteira, proventos e o cálculo de quanto sobra para investir. Você escolhe no cadastro e troca quando quiser em Ajustes.' },
  { q: 'O que são os 300 mil tokens do plano Pro?', a: 'É a cota mensal de conversa com o assistente: dá cerca de 2.400 mensagens por mês. Passando disso, o assistente continua respondendo no modo local, sem cobrança extra.' },
  { q: 'Meus dados ficam seguros?', a: 'A senha é guardada com hash, a sessão termina se você ficar parado ou fechar o navegador e você pode exportar ou apagar tudo em Ajustes, conforme a LGPD.' },
  { q: 'Posso usar no celular?', a: 'Sim. A interface é responsiva e funciona no navegador do celular, sem instalar nada.' },
];

/** Metas da demonstração, regadas uma depois da outra. */
const DEMO_GOALS = [
  { id: 'viagem', name: 'Viagem', target: 8000 },
  { id: 'reserva', name: 'Reserva de emergência', target: 15000 },
  { id: 'educacao', name: 'Educação', target: 20000 },
  { id: 'carro', name: 'Carro novo', target: 45000 },
];

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

export function LandingPage() {
  const { theme, toggle } = useTheme();
  const { status } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-card border-b-2 border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
          <Link to="/" className="flex items-center gap-3">
            <Icon name="logo" size={32} /><span className="display text-2xl">InvestIA</span>
          </Link>
          <nav className="ml-6 hidden md:flex" aria-label="Seções">
            <a className="btn-quiet" href="#recursos">Recursos</a>
            <a className="btn-quiet" href="#precos">Preços</a>
            <a className="btn-quiet" href="#duvidas">Dúvidas</a>
          </nav>
          <div className="flex-1" />
          <button type="button" className="btn-quiet !px-2" onClick={toggle} aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}>
            {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
          </button>
          {status === 'in' ? <Link to="/app" className="btn-primary">Abrir minha vila</Link> : (
            <>
              <Link to="/login" className="btn-quiet">Entrar</Link>
              <Link to="/register" className="btn-primary max-sm:!hidden">Criar conta</Link>
            </>
          )}
        </div>
      </header>

      <Hero />

      <section id="recursos" className="scroll-mt-16 bg-card">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="display text-4xl md:text-6xl max-w-2xl">Tudo que a planilha não faz</h2>
          <p className="mt-4 text-lg text-muted max-w-[60ch]">
            Cada módulo conversa com os outros: o aporte aparece no planejamento, a fatura mexe no
            limite, o relatório sai do que você lançou.
          </p>
          <dl className="mt-12 grid gap-x-16 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="group flex gap-5 border-t-2 border-line py-6">
                <Icon name={f.icon} size={64} className="group-hover:[animation:hop_0.32s_steps(3)]" />
                <div>
                  <dt className="display text-2xl">{f.title}</dt>
                  <dd className="mt-1.5 text-muted max-w-[48ch]">{f.text}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="precos" className="scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="display text-4xl md:text-6xl max-w-3xl">Comece grátis, pague quando quiser IA</h2>
          <p className="mt-4 text-lg text-muted max-w-[60ch]">
            O plano gratuito não pede cartão. O Pro libera o assistente com IA na nuvem e os relatórios em PDF.
          </p>
          <div className="mt-10 grid gap-5 lg:grid-cols-3 items-stretch">
            {PLANS.map((plan) => {
              const pro = plan.id === 'pro';
              return (
                <article key={plan.id} className={clsx('card !p-6 flex flex-col', pro && '!shadow-none outline-4 outline-coin')}>
                  <div className="flex items-center gap-3">
                    <Icon name={plan.icon} size={48} />
                    <div>
                      <h3 className="display text-2xl">{plan.name}</h3>
                      <p className={clsx('text-sm font-semibold', pro ? 'text-warning' : 'text-muted')}>{plan.note}</p>
                    </div>
                  </div>
                  <p className="mt-5"><span className="figure text-5xl">{plan.price}</span> <span className="text-muted">{plan.period}</span></p>
                  <ul className="mt-5 mb-6 flex-1 space-y-2">
                    {plan.features.map((f) => <li key={f} className="flex gap-2"><Check width={24} height={24} className="shrink-0 text-success" aria-hidden />{f}</li>)}
                    {plan.missing.map((f) => <li key={f} className="flex gap-2 text-muted"><Lock width={24} height={24} className="shrink-0 p-0.5" aria-hidden /><span><span className="sr-only">Não inclui: </span>{f}</span></li>)}
                  </ul>
                  <Link to="/register" className={pro ? 'btn-primary' : 'btn'}>{plan.cta}</Link>
                </article>
              );
            })}
          </div>
          <p className="mt-6 text-sm text-muted">Cartão de crédito, com pagamento processado por gateway certificado e nota fiscal por e-mail.</p>
        </div>
      </section>

      <section id="duvidas" className="scroll-mt-16 bg-card">
        <div className="mx-auto max-w-6xl px-4 py-20 grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div>
            <h2 className="display text-4xl md:text-5xl">Perguntas frequentes</h2>
            <Sprite image={scene.robot()} scale={5} className="bob mt-8 max-lg:hidden" />
          </div>
          <div className="border-t-2 border-line">
            {FAQ.map((item, i) => (
              <details key={item.q} name="duvidas" open={i === 0} className="group border-b-2 border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold hover:text-accent">
                  {item.q}
                  <ChevronDown aria-hidden className="shrink-0 group-open:rotate-180" />
                </summary>
                <p className="pb-5 text-muted max-w-[68ch]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="rail">
        <div className="mx-auto max-w-6xl px-4 pt-16 flex flex-wrap items-end justify-between gap-x-10 gap-y-8">
          <div className="pb-16">
            <h2 className="display text-4xl md:text-6xl text-white max-w-xl">Plante hoje, colha no fim do mês</h2>
            <p className="mt-4 text-lg max-w-[48ch]">Crie a conta em menos de um minuto e veja quanto sobra para aportar.</p>
            <Link to="/register" className="btn-primary mt-7 !px-6 !min-h-12 text-lg">Criar conta grátis <ArrowRight aria-hidden /></Link>
          </div>
          <div className="flex items-end" aria-hidden>
            {[1, 2, 3, 5].map((stage) => <Sprite key={stage} image={scene.plant(stage)} scale={3} />)}
          </div>
        </div>
        <footer className="border-t-2 border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-6 text-sm">
            <span className="flex items-center gap-2 font-semibold text-white"><Icon name="logo" size={24} /> InvestIA</span>
            <a href="#recursos" className="hover:text-white">Recursos</a>
            <a href="#precos" className="hover:text-white">Preços</a>
            <a href="#duvidas" className="hover:text-white">Dúvidas</a>
            <Link to="/login" className="hover:text-white">Entrar</Link>
            <Link to="/privacidade" className="hover:text-white">Privacidade</Link>
            <Link to="/termos" className="hover:text-white">Termos</Link>
            <span className="sm:ml-auto">© {new Date().getFullYear()} InvestIA, feito no Brasil</span>
          </div>
        </footer>
      </section>
    </div>
  );
}

/** A vila de demonstração responde aos controles: é o produto em miniatura. */
function Hero() {
  const [monthly, setMonthly] = useState(500);
  const [months, setMonths] = useState(18);
  const total = monthly * months;

  const plants = useMemo(() => {
    let left = total;
    return DEMO_GOALS.map((g) => {
      const saved = Math.min(left, g.target);
      left -= saved;
      return { id: g.id, name: g.name, progressPct: (saved / g.target) * 100, left: g.target - saved };
    });
  }, [total]);

  const done = plants.filter((p) => p.progressPct >= 100);
  const growing = plants.find((p) => p.progressPct < 100);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const time = [years && `${years} ${years === 1 ? 'ano' : 'anos'}`, rest && `${rest} ${rest === 1 ? 'mês' : 'meses'}`].filter(Boolean).join(' e ');

  return (
    <section style={{ background: 'var(--sky-1)', color: 'var(--sky-ink)' }}>
      <div className="mx-auto max-w-6xl px-4 pt-12 md:pt-16 pb-6 grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-center">
        <div>
          <h1 className="display text-5xl sm:text-6xl md:text-7xl">Faça seu dinheiro crescer como uma vila</h1>
          <p className="mt-5 text-lg max-w-[52ch]">
            Planeje os gastos do mês, plante metas, acompanhe a carteira e peça ao assistente para
            registrar tudo. Sem planilha e sem conectar o banco.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/register" className="btn-primary !px-6 !min-h-12 text-lg">Criar conta grátis <ArrowRight aria-hidden /></Link>
            <a href="#precos" className="btn !px-5 !min-h-12 text-lg">Ver planos</a>
          </div>
          <p className="mt-4 text-sm">Sem cartão no plano gratuito. Cancele quando quiser.</p>
        </div>

        <div className="card text-content" style={{ '--frame': '#1b2a41' } as React.CSSProperties}>
          <h2 className="card-title mb-4">Experimente: regue as metas</h2>
          <Slider label="Guardando por mês" value={monthly} min={50} max={3000} step={50} format={brl} onChange={setMonthly} />
          <div className="h-3" />
          <Slider label="Durante" value={months} min={1} max={60} step={1} format={() => time} onChange={setMonths} />
          <p className="mt-4 border-t-2 border-line pt-4" aria-live="polite">
            <strong className="figure text-3xl">{brl(total)}</strong>{' '}
            {done.length === plants.length ? 'bastam para colher as quatro metas.'
              : <>guardados{done.length > 0 && <>, {done.length} {done.length === 1 ? 'meta colhida' : 'metas colhidas'}</>}. Faltam {brl(growing!.left)} para {growing!.name.toLowerCase()}.</>}
          </p>
          <p className="text-sm text-muted mt-1">Conta simples, sem somar rendimentos.</p>
        </div>
      </div>

      <Village
        planning={{ title: 'Planejamento', value: 'Tudo pago', allPaid: true, hasPending: false }}
        income={{ title: 'Entradas', value: `${brl(monthly)} guardados` }}
        goals={{ title: 'Metas', value: `${done.length} de 4 colhidas`, plants }}
        portfolio={{ title: 'Carteira', value: 'Cresce com você', floors: 1 + Math.min(3, Math.floor(total / 20000)) }}
      />
    </section>
  );
}
