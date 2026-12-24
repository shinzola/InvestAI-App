import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LegalLinks } from './SiteFooter';
import { Icon, Sprite } from '../pixel/Sprite';
import { Village } from '../pixel/Village';
import { scene } from '../../lib/pixel/scene';

const DEMO_PLANTS = [
  { id: 'a', name: 'Broto', progressPct: 10 },
  { id: 'b', name: 'Arbusto', progressPct: 50 },
  { id: 'c', name: 'Colheita', progressPct: 100 },
];

/** Formulário à esquerda; a vila ocupa a direita nas telas largas. */
export function AuthLayout({ message, children }: { message: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
      <main className="bg-card flex flex-col px-5 sm:px-10 py-6">
        <Link to="/" className="flex items-center gap-3 w-max" aria-label="InvestIA, página inicial">
          <Icon name="logo" size={32} /><span className="display text-2xl">InvestIA</span>
        </Link>
        <div className="my-auto py-8 w-full max-w-md mx-auto">{children}</div>
        <nav aria-label="Informações legais" className="flex flex-wrap gap-x-5 gap-y-1 text-sm"><LegalLinks className="link" /></nav>
      </main>
      <aside className="hidden lg:flex flex-col" style={{ background: 'var(--sky-1)', color: 'var(--sky-ink)' }} aria-hidden>
        <div className="flex-1 flex items-center justify-center px-10">
          <div className="flex items-end gap-6 max-w-lg">
            <Sprite image={scene.robot()} scale={5} />
            <p className="bubble !p-5 display text-3xl mb-16">{message}</p>
          </div>
        </div>
        <Village
          planning={{ title: 'Planejamento', value: 'Contas do mês', allPaid: true, hasPending: false }}
          goals={{ title: 'Metas', value: 'O que você planta', plants: DEMO_PLANTS }}
          portfolio={{ title: 'Carteira', value: 'O que você colhe', floors: 3 }}
        />
      </aside>
    </div>
  );
}
