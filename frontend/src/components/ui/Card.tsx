import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { Icon } from '../pixel/Sprite';
import type { IconName } from '../../lib/pixel/icons';

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, action, children, className }: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx('card min-w-0', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-2 mb-4">
          {title && <h2 className="card-title">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Números lado a lado numa faixa única, separados por linhas. */
export function Figures({ items }: {
  items: { label: string; value: string; hint?: ReactNode; tone?: 'positive' | 'negative' }[];
}) {
  return (
    <dl className="card !p-0 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-[2px] !bg-line">
      {items.map((item) => (
        <div key={item.label} className="bg-card px-5 py-4 max-[560px]:last:odd:col-span-full">
          <dt className="text-sm text-muted">{item.label}</dt>
          <dd className={clsx('figure text-3xl mt-1', item.tone === 'positive' && 'text-success', item.tone === 'negative' && 'text-danger')}>
            {item.value}
          </dd>
          {item.hint && <dd className="text-sm text-muted mt-1">{item.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function EmptyState({ title, subtitle, action, icon = 'chest' }: {
  title: string; subtitle?: string; action?: ReactNode; icon?: IconName;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center gap-1.5">
      <Icon name={icon} size={64} className="mb-2" />
      <p className="font-semibold">{title}</p>
      {subtitle && <p className="text-muted max-w-sm">{subtitle}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      icon="robot"
      title="Não consegui carregar estes dados"
      subtitle="O servidor não respondeu. Confira a conexão e tente de novo."
      action={<button type="button" className="btn" onClick={onRetry}>Tentar de novo</button>}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton', className)} aria-hidden />;
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10" />)}
    </div>
  );
}
