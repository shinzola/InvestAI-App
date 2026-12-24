import { useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { portfolioApi } from '../../services/endpoints';
import { problemDetailMessage } from '../../services/api';
import { formatDate, perUnit } from '../../utils/format';
import { Card, EmptyState, Skeleton } from '../ui/Card';
import { brl, Field, Input, Segments } from '../ui/Form';
import { AssetSearch, type AssetClass } from './AssetSearch';

interface Row { ticker: string; name: string; type: AssetClass; quantity: string; manual: string }

const MAX_ROWS = 10;
const unitName = (type: AssetClass) => (type === 'FII' ? 'cota' : 'ação');
const times = (n: number) => `${n} ${n === 1 ? 'pagamento' : 'pagamentos'}`;

/** Quanto cada fundo ou ação pagaria, repetindo o último provento. */
export function DividendSimulator() {
  const [assetClass, setAssetClass] = useState<AssetClass>('FII');
  const [rows, setRows] = useState<Row[]>([]);
  const positions = useQuery({ queryKey: ['positions'], queryFn: () => portfolioApi.positions().then((r) => r.data) });
  const histories = useQueries({
    queries: rows.map((row) => ({
      queryKey: ['dividend-history', row.type, row.ticker],
      queryFn: () => portfolioApi.dividendHistory(row.ticker, row.type).then((r) => r.data),
      staleTime: 30 * 60_000,
      retry: false,
    })),
  });

  const add = (asset: { ticker: string; name: string; type: AssetClass }, quantity = '100') =>
    setRows((list) => (list.some((r) => r.ticker === asset.ticker) || list.length >= MAX_ROWS
      ? list : [{ ticker: asset.ticker, name: asset.name, type: asset.type, quantity, manual: '' }, ...list]));
  const change = (ticker: string, patch: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.ticker === ticker ? { ...r, ...patch } : r)));

  const owned = (positions.data ?? []).filter((p) =>
    p.quantity > 0 && (p.type === 'ACAO' || p.type === 'FII') && !rows.some((r) => r.ticker === p.ticker));

  const results = rows.map((row, i) => {
    const quantity = Math.max(0, Number(row.quantity) || 0);
    const history = histories[i]?.data;
    const unit = history?.lastPaymentPerUnit ?? (Number(row.manual) > 0 ? Number(row.manual) : null);
    return { row, quantity, history, query: histories[i], unit, amount: unit == null ? null : unit * quantity };
  });
  const known = results.filter((r) => r.amount != null);
  const total = known.reduce((sum, r) => sum + r.amount!, 0);

  return (
    <div className="space-y-5">
      <Card title="Quanto você receberia de proventos?">
        <p className="max-w-[65ch] mb-4">Escolha fundos ou ações e a quantidade. A conta usa o último provento que cada um pagou.</p>
        <div className="space-y-4 max-w-2xl">
          <Segments
            label="Tipo de ativo"
            value={assetClass}
            onChange={setAssetClass}
            options={[{ value: 'FII', label: 'FII ou Fiagro' }, { value: 'ACAO', label: 'Ação' }]}
          />
          {rows.length < MAX_ROWS
            ? <AssetSearch key={assetClass} assetClass={assetClass} onPick={(a) => add(a)} />
            : <p className="text-muted">A simulação aceita até {MAX_ROWS} ativos. Remova um para incluir outro.</p>}
          {owned.length > 0 && (
            <div>
              <p className="label">Usar da sua carteira</p>
              <div className="flex flex-wrap gap-2">
                {owned.slice(0, 12).map((p) => (
                  <button key={p.assetId} type="button" className="btn" onClick={() => add({ ticker: p.ticker, name: p.name, type: p.type as AssetClass }, String(p.quantity))}>
                    {p.ticker} <span className="text-muted font-normal">{p.quantity.toLocaleString('pt-BR')}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      {rows.length === 0 && (
        <Card><EmptyState icon="coins" title="Nenhum ativo na simulação" subtitle="Busque um fundo, como MXRF11, e informe quantas cotas você teria." /></Card>
      )}

      {known.length > 1 && (
        <Card title="Somando tudo">
          <p><span className="figure text-5xl">{brl(total)}</span> <span className="text-muted">se cada um repetir o último pagamento</span></p>
          {known.length < rows.length && <p className="text-sm text-muted mt-1">Sem contar os ativos que ainda estão sem valor.</p>}
        </Card>
      )}

      {results.map(({ row, quantity, history, query, unit, amount }) => (
        <Card key={row.ticker} title={row.ticker} action={<button type="button" className="link text-sm" aria-label={`Remover ${row.ticker} da simulação`} onClick={() => setRows(rows.filter((r) => r !== row))}>Remover</button>}>
          <p className="text-sm text-muted -mt-3 mb-4 truncate">{row.name}</p>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[10rem_minmax(0,1fr)] items-start">
            <Field label={row.type === 'FII' ? 'Quantas cotas' : 'Quantas ações'}>
              <Input type="number" inputMode="decimal" min={0} max={1e9} step="any" value={row.quantity} onChange={(e) => change(row.ticker, { quantity: e.target.value })} />
            </Field>
            <div className="min-w-0" aria-live="polite">
              {query?.isLoading ? <Skeleton className="h-20" /> : (
                <>
                  {query?.isError && (
                    <div className="mb-4">
                      <p className="mb-2">{problemDetailMessage(query.error)}. Se souber o valor, informe abaixo.</p>
                      <div className="max-w-60">
                        <Field label={`Último valor por ${unitName(row.type)} (R$)`}>
                          <Input type="number" inputMode="decimal" min={0} max={1e6} step="any" placeholder="0,095" value={row.manual} onChange={(e) => change(row.ticker, { manual: e.target.value })} />
                        </Field>
                      </div>
                    </div>
                  )}
                  {amount != null && unit != null && (
                    <>
                      <p className="text-sm text-muted">Você receberia</p>
                      <p className="figure text-5xl">{brl(amount)}</p>
                      <p className="mt-1">
                        {quantity.toLocaleString('pt-BR')} × {perUnit(unit)} por {unitName(row.type)}
                        {history && <span className="text-muted">, pago em {formatDate(history.lastPaymentDate)}</span>}
                      </p>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
          {history && (
            <>
              <dl className="mt-5 pt-4 border-t-2 border-line grid gap-4 grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
                <div>
                  <dt className="text-sm text-muted">Nos últimos 12 meses</dt>
                  <dd className="figure text-2xl">{brl(history.last12mPerUnit * quantity)}</dd>
                  <dd className="text-sm text-muted">{times(history.payments.length)}</dd>
                </div>
                {history.price != null && history.price > 0 && (
                  <>
                    <div>
                      <dt className="text-sm text-muted">Custo pela cotação atual</dt>
                      <dd className="figure text-2xl">{brl(history.price * quantity)}</dd>
                      <dd className="text-sm text-muted">{brl(history.price)} por {unitName(row.type)}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-muted">Proventos sobre o preço</dt>
                      <dd className="figure text-2xl">{((history.last12mPerUnit / history.price) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%</dd>
                      <dd className="text-sm text-muted">em 12 meses</dd>
                    </div>
                  </>
                )}
              </dl>
              {history.payments.length > 0 && (
                <details className="mt-4">
                  <summary className="link cursor-pointer w-max">Ver os pagamentos</summary>
                  <table className="table mt-3">
                    <thead><tr><th>Pago em</th><th className="right">Por {unitName(row.type)}</th><th className="right">Você receberia</th></tr></thead>
                    <tbody>
                      {history.payments.map((p) => (
                        <tr key={p.paymentDate}>
                          <td>{formatDate(p.paymentDate)}</td>
                          <td className="right">{perUnit(p.perUnit)}</td>
                          <td className="right font-semibold">{brl(p.perUnit * quantity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}
              {row.type === 'ACAO' && <p className="text-sm text-muted mt-3">Ações não têm pagamento mensal fixo: o valor e a data mudam a cada distribuição.</p>}
            </>
          )}
        </Card>
      ))}

      {rows.length > 0 && (
        <p className="text-sm text-muted max-w-[75ch]">
          Valores brutos, com dados da brapi. Juros sobre capital próprio têm imposto retido na fonte.
          A simulação repete pagamentos passados, que não garantem os próximos, e não é recomendação de compra.
        </p>
      )}
    </div>
  );
}
