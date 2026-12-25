import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { brl } from '../ui/Form';

export interface ChartSeries { key: string; label: string; color: string }
/** `title` é o rótulo completo, usado na dica; `label` é o do eixo. */
export type ChartRow = { label: string; title: string } & Record<string, string | number>;

const compact = (v: number) => v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 2 });
const tick = { fill: 'var(--muted)', fontSize: 13 };
const margin = { top: 8, right: 8, bottom: 0, left: 0 };

function Tip({ active, payload, series }: { active?: boolean; payload?: { payload: ChartRow }[]; series: ChartSeries[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="frame bg-card p-3 text-sm">
      <p className="text-muted mb-1 first-letter:uppercase">{row.title}</p>
      {series.map((s) => (
        <p key={s.key} className="flex items-center gap-2">
          <span className="h-1 w-3 shrink-0" style={{ background: s.color }} aria-hidden />
          <strong className="num">{brl(Number(row[s.key]))}</strong> <span className="text-muted">{s.label}</span>
        </p>
      ))}
    </div>
  );
}

/** Barras lado a lado; `selected` destaca uma posição e o clique escolhe outra. */
export function GroupedBars({ data, series, selected, onSelect }: {
  data: ChartRow[]; series: ChartSeries[]; selected?: number; onSelect?: (index: number) => void;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        margin={margin}
        barGap={2}
        maxBarSize={24}
        className={onSelect && 'cursor-pointer'}
        onClick={(e) => { if (typeof e?.activeTooltipIndex === 'number') onSelect?.(e.activeTooltipIndex); }}
      >
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="label" stroke="var(--line-strong)" tick={tick} tickLine={false} minTickGap={8} />
        <YAxis width={56} tickFormatter={compact} tick={tick} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'var(--card-2)' }} content={<Tip series={series} />} />
        {series.map((s) => (
          <Bar key={s.key} dataKey={s.key} fill={s.color} isAnimationActive={false}>
            {data.map((_, i) => <Cell key={i} fillOpacity={selected === undefined || selected === i ? 1 : 0.45} />)}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function BalanceLine({ data, series }: { data: ChartRow[]; series: ChartSeries }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ ...margin, right: 20 }}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="label" stroke="var(--line-strong)" tick={tick} tickLine={false} minTickGap={8} />
        <YAxis width={56} tickFormatter={compact} tick={tick} axisLine={false} tickLine={false} />
        <ReferenceLine y={0} stroke="var(--line-strong)" />
        <Tooltip cursor={{ stroke: 'var(--line-strong)' }} content={<Tip series={[series]} />} />
        <Line dataKey={series.key} stroke={series.color} strokeWidth={2} dot={{ r: 4, fill: series.color, stroke: 'var(--card)', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
