import { lazy, Suspense, type ReactNode } from 'react';
import { Skeleton } from '../ui/Card';
import { Money } from '../ui/Form';
import type { ChartRow, ChartSeries } from './Charts';

export const GroupedBars = lazy(() => import('./Charts').then((m) => ({ default: m.GroupedBars })));
export const BalanceLine = lazy(() => import('./Charts').then((m) => ({ default: m.BalanceLine })));

/** Legenda, gráfico e a mesma informação em tabela. */
export function ChartFrame({ label, column, data, series, children }: {
  label: string; column: string; data: ChartRow[]; series: ChartSeries[]; children: ReactNode;
}) {
  return (
    <div>
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-sm">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2"><span className="h-3 w-3" style={{ background: s.color }} aria-hidden />{s.label}</li>
          ))}
        </ul>
      )}
      <div className="h-60" role="group" aria-label={`Gráfico: ${label}`}>
        <Suspense fallback={<Skeleton className="h-full" />}>{children}</Suspense>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer link w-max">Ver em tabela</summary>
        <div className="max-h-72 overflow-auto mt-2">
          <table className="table">
            <thead><tr><th>{column}</th>{series.map((s) => <th key={s.key} className="right">{s.label}</th>)}</tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.title}>
                  <td><span className="inline-block first-letter:uppercase">{row.title}</span></td>
                  {series.map((s) => <td key={s.key} className="right"><Money value={Number(row[s.key])} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
