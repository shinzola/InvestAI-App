import { clsx } from 'clsx';

export type MeterTone = 'success' | 'warning' | 'danger' | 'accent' | 'coin';

const COLORS: Record<MeterTone, string> = {
  success: 'var(--c3)',
  warning: 'var(--c2)',
  danger: 'var(--danger)',
  accent: 'var(--c1)',
  coin: 'var(--coin)',
};

/** Barra de blocos: cada bloco cheio vale 100/blocks por cento. */
export function Meter({ pct, tone = 'accent', blocks = 20, label, className }: {
  pct: number;
  tone?: MeterTone;
  blocks?: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  // qualquer progresso aparece; "cheio" só com 100%
  const filled = clamped >= 100 ? blocks : clamped > 0 ? Math.max(1, Math.min(blocks - 1, Math.round((clamped / 100) * blocks))) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={clsx('flex gap-[2px] bg-card-2 p-[2px] frame', className)}
    >
      {Array.from({ length: blocks }, (_, i) => (
        <span key={i} className="h-2.5 flex-1" style={{ background: i < filled ? COLORS[tone] : 'transparent' }} />
      ))}
    </div>
  );
}
