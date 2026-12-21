import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Money } from './ui/Form';

const compact = (v: number) =>
  v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

const yearTicks = (years: number) => {
  const step = Math.max(1, Math.ceil(years / 5));
  return Array.from({ length: Math.floor(years / step) + 1 }, (_, i) => i * step * 12);
};

export default function SimulatorChart({ series, lines, years }: {
  series: object[];
  lines: { key: string; label: string; color: string }[];
  years: number;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="month" type="number" domain={[0, 'dataMax']} tickFormatter={(m: number) => `${Math.round(m / 12)} ${Math.round(m / 12) === 1 ? 'ano' : 'anos'}`} ticks={yearTicks(years)} stroke="var(--line-strong)" tick={{ fill: 'var(--muted)', fontSize: 13 }} />
        <YAxis width={56} tickFormatter={compact} stroke="var(--line-strong)" tick={{ fill: 'var(--muted)', fontSize: 13 }} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ stroke: 'var(--line-strong)' }}
          content={({ active, payload, label }) => active && payload?.length ? (
            <div className="frame bg-card p-3 text-sm">
              <p className="font-semibold mb-1">{label < 12 ? `${label} meses` : `${(label / 12).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} anos`}</p>
              {lines.map((l) => {
                const value = payload.find((p) => p.dataKey === l.key)?.value;
                return (
                  <p key={l.key} className="flex items-center gap-2">
                    <span className="h-1 w-3" style={{ background: l.color }} />{l.label}: <Money value={Number(value ?? 0)} className="font-semibold ml-auto" />
                  </p>
                );
              })}
            </div>
          ) : null}
        />
        {lines.map((l) => (
          <Line key={l.key} type="stepAfter" dataKey={l.key} stroke={l.color} strokeWidth={3} dot={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
