import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Download, Lock, Plus, Reload } from 'pixelarticons/react';
import { clsx } from 'clsx';
import { analyticsApi, portfolioApi } from '../services/endpoints';
import { Card, EmptyState, ErrorState, Figures, PageHeader, Skeleton, SkeletonRows } from '../components/ui/Card';
import { brl, Field, Input, Modal, Money, Segments, Select } from '../components/ui/Form';
import { EarningsTab } from '../components/portfolio/EarningsTab';
import { useToast } from '../components/ui/Toast';
import { problemDetailMessage } from '../services/api';
import { todayInput } from '../utils/format';
import { assetTypeLabel } from '../lib/labels';
import { downloadBlob } from '../lib/download';
import { usePlan } from '../hooks/usePlan';
import { useUrlFlag, useUrlValue } from '../hooks/useUrlFlag';
import type { Position } from '../types';

const TABS = ['posicoes', 'alocacao', 'proventos'] as const;

export function PortfolioPage() {
  const [open, setOpen] = useUrlFlag('novo');
  const [tab, setTab] = useUrlValue('aba', TABS);
  const positions = useQuery({ queryKey: ['positions'], queryFn: () => portfolioApi.positions().then((r) => r.data) });

  const list = positions.data ?? [];
  const total = list.reduce((acc, p) => acc + p.marketValue, 0);
  const invested = list.reduce((acc, p) => acc + p.invested, 0);
  const unrealized = list.reduce((acc, p) => acc + p.unrealizedResult, 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Carteira" subtitle="Posições, alocação e os proventos que elas pagam.">
        <button type="button" className="btn-primary" onClick={() => setOpen(true)}><Plus aria-hidden /> Nova operação</button>
      </PageHeader>

      <Figures
        items={[
          { label: 'Valor de mercado', value: brl(total) },
          { label: 'Custo investido', value: brl(invested) },
          {
            label: 'Resultado não realizado',
            value: brl(unrealized),
            tone: unrealized > 0 ? 'positive' : unrealized < 0 ? 'negative' : undefined,
            hint: invested > 0 ? `${((unrealized / invested) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })}% sobre o custo` : undefined,
          },
        ]}
      />

      <Segments
        label="Seção da carteira"
        value={tab}
        onChange={setTab}
        options={[{ value: 'posicoes', label: 'Posições' }, { value: 'alocacao', label: 'Alocação' }, { value: 'proventos', label: 'Proventos' }]}
      />

      {tab === 'posicoes' && (
        <>
          <Card title="Posições">
            {positions.isLoading ? <SkeletonRows /> : positions.isError ? <ErrorState onRetry={() => void positions.refetch()} /> : list.length === 0 ? (
              <EmptyState
                icon="chart"
                title="Carteira vazia"
                subtitle="Registre uma compra para começar a acompanhar suas posições."
                action={<button type="button" className="btn" onClick={() => setOpen(true)}>Registrar compra</button>}
              />
            ) : <PositionsTable list={list} />}
          </Card>
          {list.length > 0 && <PositionsReport />}
        </>
      )}
      {tab === 'alocacao' && <AllocationTab />}
      {tab === 'proventos' && <EarningsTab />}

      <Modal open={open} title="Nova operação" onClose={() => setOpen(false)}>
        <OperationForm onDone={() => setOpen(false)} />
      </Modal>
    </div>
  );
}

type SortKey = 'ticker' | 'quantity' | 'averagePrice' | 'currentPrice' | 'marketValue' | 'unrealizedResult';

const COLUMNS: { key: SortKey; label: string; right?: boolean; wide?: boolean }[] = [
  { key: 'ticker', label: 'Ativo' },
  { key: 'quantity', label: 'Qtd.', right: true, wide: true },
  { key: 'averagePrice', label: 'Preço médio', right: true, wide: true },
  { key: 'currentPrice', label: 'Cotação', right: true, wide: true },
  { key: 'marketValue', label: 'Valor', right: true },
  { key: 'unrealizedResult', label: 'Resultado', right: true },
];

function PositionsTable({ list }: { list: Position[] }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'marketValue', desc: true });

  const refreshQuote = useMutation({
    mutationFn: async ({ assetId, ticker }: { assetId: string; ticker: string }) => {
      const { data: quote } = await portfolioApi.currentQuote(ticker);
      await portfolioApi.registerQuote(assetId, { date: todayInput(), price: quote.price, source: quote.source || 'BRAPI' });
      return quote;
    },
    onSuccess: (quote) => {
      notify('success', `${quote.ticker} atualizado: ${brl(quote.price)}`);
      void qc.invalidateQueries();
    },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const sorted = useMemo(() => [...list].sort((a, b) => {
    const x = a[sort.key];
    const y = b[sort.key];
    const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return sort.desc ? -order : order;
  }), [list, sort]);

  return (
    <div className="relative overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            {COLUMNS.map((c) => {
              const active = sort.key === c.key;
              return (
                <th key={c.key} className={clsx(c.right && 'right', c.wide && 'max-sm:hidden')} aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                  <button type="button" className={clsx('inline-flex items-center gap-1 hover:text-content', active && 'text-content')} onClick={() => setSort({ key: c.key, desc: active ? !sort.desc : c.key !== 'ticker' })}>
                    {c.label}
                    {active && (sort.desc ? <ArrowDown width={16} height={16} aria-hidden /> : <ArrowUp width={16} height={16} aria-hidden />)}
                  </button>
                </th>
              );
            })}
            <th><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => {
            const busy = refreshQuote.isPending && refreshQuote.variables?.assetId === p.assetId;
            return (
              <tr key={p.assetId}>
                <td><span className="font-semibold">{p.ticker}</span><span className="block text-sm text-muted">{assetTypeLabel(p.type)}</span><span className="block sm:hidden text-sm text-muted">{p.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 8 })} un.</span></td>
                <td className="right max-sm:hidden">{p.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 8 })}</td>
                <td className="right max-sm:hidden"><Money value={p.averagePrice} /></td>
                <td className="right max-sm:hidden"><Money value={p.currentPrice} /></td>
                <td className="right font-semibold"><Money value={p.marketValue} /></td>
                <td className="right">
                  <Money value={p.unrealizedResult} signed className="font-semibold" />
                  <span className="block text-sm text-muted">{p.unrealizedPct.toLocaleString('pt-BR', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })}%</span>
                </td>
                <td className="right w-12">
                  {(p.type === 'ACAO' || p.type === 'FII') && (
                    <button type="button" className="btn-quiet !px-2" onClick={() => refreshQuote.mutate({ assetId: p.assetId, ticker: p.ticker })} disabled={refreshQuote.isPending} aria-label={`Atualizar cotação de ${p.ticker}`} title="Atualizar cotação">
                      <Reload width={20} height={20} aria-hidden className={clsx(busy && 'animate-spin')} />
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PositionsReport() {
  const { notify } = useToast();
  const { canPdf } = usePlan();
  const [type, setType] = useState<'ALL' | 'ACAO' | 'FII'>('ALL');
  const exporting = useMutation({
    mutationFn: () => portfolioApi.positionsPdf(type),
    onSuccess: ({ data }) => { downloadBlob(data, `carteira-${type.toLowerCase()}.pdf`); notify('success', 'Relatório da carteira gerado'); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });
  return (
    <Card title="Relatório em PDF">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-muted flex-1 min-w-56">
          {canPdf ? 'Baixe as posições atuais para guardar ou enviar.' : 'A exportação em PDF faz parte do plano Pro.'}
        </p>
        <div className="w-56">
          <Select value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Ativos do relatório">
            <option value="ALL">Ações e fundos</option>
            <option value="ACAO">Somente ações</option>
            <option value="FII">Somente fundos e Fiagros</option>
          </Select>
        </div>
        <button type="button" className="btn" onClick={() => exporting.mutate()} disabled={exporting.isPending || !canPdf}>
          {canPdf ? <Download aria-hidden /> : <Lock aria-hidden />} {exporting.isPending ? 'Gerando…' : 'Baixar PDF'}
        </button>
      </div>
    </Card>
  );
}

const SERIES = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];

/** Reparte 100 blocos entre as classes pelo método dos maiores restos. */
function shareBlocks(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * 100);
  const blocks = exact.map(Math.floor);
  let left = 100 - blocks.reduce((a, b) => a + b, 0);
  for (const i of exact.map((_, i) => i).sort((a, b) => (exact[b] - blocks[b]) - (exact[a] - blocks[a]))) {
    if (left-- <= 0) break;
    blocks[i] += 1;
  }
  return blocks;
}

function AllocationTab() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  // a divisão atual vem do resumo; o relatório de alocação só cobre classes com alvo
  const current = useQuery({
    queryKey: ['breakdown', year, month],
    queryFn: () => analyticsApi.breakdown(year, month).then((r) => r.data),
  });
  const targets = useQuery({ queryKey: ['allocation'], queryFn: () => portfolioApi.allocation().then((r) => r.data) });
  const [focus, setFocus] = useState<string | null>(null);

  const classes = useMemo(() => {
    const rows = targets.data?.rows ?? [];
    const target = (type: string) => rows.find((r) => r.assetClass === type)?.targetPct ?? null;
    const held = (current.data?.portfolio ?? []).map((p) => ({ assetClass: p.label, currentPct: p.pct, targetPct: target(p.label) }));
    const missing = rows.filter((r) => !held.some((h) => h.assetClass === r.assetClass))
      .map((r) => ({ assetClass: r.assetClass, currentPct: 0, targetPct: r.targetPct as number | null }));
    return [...held, ...missing]
      .sort((a, b) => b.currentPct - a.currentPct)
      .map((c, i) => ({ ...c, color: SERIES[Math.min(i, SERIES.length - 1)] }));
  }, [current.data, targets.data]);
  const held = classes.filter((c) => c.currentPct > 0);
  const counts = shareBlocks(held.map((c) => c.currentPct));
  const cells = held.flatMap((c, i) => Array.from({ length: counts[i] }, () => c));
  const actions = targets.data?.suggestions ?? [];

  return (
    <div className="grid gap-5 lg:grid-cols-2 items-start">
      <Card title="Alocação por classe">
        {current.isLoading ? <Skeleton className="h-64" /> : current.isError ? <ErrorState onRetry={() => void current.refetch()} /> : !classes.length ? (
          <EmptyState icon="target" title="Sem alocação para mostrar" subtitle="Registre operações para ver como a carteira se divide entre as classes." />
        ) : (
          <div className="grid gap-6 sm:grid-cols-[auto_1fr] items-start">
            <div>
              <div className="grid grid-cols-10 gap-[2px] w-max" role="img" aria-label={held.map((c) => `${assetTypeLabel(c.assetClass)} ${c.currentPct}%`).join(', ')}>
                {cells.map((c, i) => (
                  <span
                    key={i}
                    title={`${assetTypeLabel(c.assetClass)}: ${c.currentPct.toLocaleString('pt-BR')}%`}
                    className="h-5 w-5"
                    style={{ background: c.color, opacity: focus && focus !== c.assetClass ? 0.22 : 1, boxShadow: 'inset 0 -3px 0 rgb(0 0 0 / 0.16)' }}
                    onMouseEnter={() => setFocus(c.assetClass)}
                    onMouseLeave={() => setFocus(null)}
                  />
                ))}
              </div>
              <p className="text-sm text-muted mt-2">Cada bloco vale 1% da carteira.</p>
            </div>
            <ul className="space-y-1">
              {classes.map((c) => (
                <li key={c.assetClass} className={clsx('px-2 py-1.5', focus === c.assetClass && 'bg-card-2')} onMouseEnter={() => setFocus(c.assetClass)} onMouseLeave={() => setFocus(null)}>
                  <p className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0" style={{ background: c.color }} aria-hidden />
                    <span className="flex-1 font-semibold">{assetTypeLabel(c.assetClass)}</span>
                    <span className="num font-semibold">{c.currentPct.toLocaleString('pt-BR')}%</span>
                  </p>
                  <p className="num text-sm text-muted pl-5">{c.targetPct != null ? `Alvo: ${c.targetPct.toLocaleString('pt-BR')}%` : 'Sem alvo definido'}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card title="Para voltar ao alvo">
        {targets.isLoading ? <SkeletonRows /> : targets.isError ? <ErrorState onRetry={() => void targets.refetch()} /> : !actions.length ? (
          <EmptyState icon="shield" title={targets.data?.rows.length ? 'Carteira no alvo' : 'Nenhum alvo definido'} subtitle={targets.data?.rows.length ? 'Nenhuma classe está a 5 pontos ou mais do alvo.' : 'Sem alvo por classe não há o que rebalancear.'} />
        ) : (
          <table className="table">
            <thead><tr><th>Classe</th><th>Ajuste</th><th className="right">Valor</th></tr></thead>
            <tbody>
              {actions.map((r) => (
                <tr key={r.assetClass}>
                  <td className="font-semibold">{assetTypeLabel(r.assetClass)}</td>
                  <td><span className={r.action === 'AUMENTAR' ? 'tag-success' : 'tag-danger'}>{r.action === 'AUMENTAR' ? 'Aumentar' : 'Reduzir'}</span></td>
                  <td className="right"><Money value={r.amount} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function OperationForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const assets = useQuery({ queryKey: ['assets'], queryFn: () => portfolioApi.assets().then((r) => r.data) });
  const [form, setForm] = useState({ ticker: '', assetClass: 'ACAO' as 'ACAO' | 'FII', type: 'BUY' as 'BUY' | 'SELL', quantity: '', date: todayInput() });
  const [searchText, setSearchText] = useState('');
  const [term, setTerm] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(searchText.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const search = useQuery({
    queryKey: ['market-asset-search', form.assetClass, term],
    queryFn: () => portfolioApi.searchAssets(term, form.assetClass).then((r) => r.data),
    enabled: term.length >= 2,
    staleTime: 60_000,
  });
  const asset = search.data?.find((a) => a.ticker === form.ticker);

  const create = useMutation({
    mutationFn: async () => {
      if (!asset || asset.price == null) throw new Error('Selecione um ativo com cotação disponível');
      const existing = assets.data?.find((a) => a.ticker === asset.ticker);
      const assetId = existing?.id ?? (await portfolioApi.createAsset({ ticker: asset.ticker, name: asset.name, type: asset.type })).data.id;
      await portfolioApi.createOperation({ assetId, type: form.type, quantity: form.quantity, price: String(asset.price), fees: '0', date: form.date });
      await portfolioApi.registerQuote(assetId, { date: todayInput(), price: asset.price, source: asset.source.toUpperCase() });
    },
    onSuccess: () => { notify('success', 'Operação registrada'); void qc.invalidateQueries(); onDone(); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const searching = searchText.trim().length >= 2 && (search.isFetching || term !== searchText.trim());

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
      <div className="flex flex-wrap gap-2">
        <Segments label="Operação" value={form.type} onChange={(type) => setForm({ ...form, type })} options={[{ value: 'BUY', label: 'Compra' }, { value: 'SELL', label: 'Venda' }]} />
        <Segments
          label="Tipo de ativo"
          value={form.assetClass}
          onChange={(assetClass) => { setForm({ ...form, assetClass, ticker: '' }); setSearchText(''); }}
          options={[{ value: 'ACAO', label: 'Ação' }, { value: 'FII', label: 'FII ou Fiagro' }]}
        />
      </div>

      <Field label={form.assetClass === 'FII' ? 'Buscar fundo' : 'Buscar ação'}>
        <Input
          autoComplete="off"
          value={searchText}
          placeholder={form.assetClass === 'FII' ? 'Ticker ou nome, como HGLG11' : 'Ticker ou nome, como PETR4'}
          onChange={(e) => { setSearchText(e.target.value); setForm((f) => ({ ...f, ticker: '' })); }}
        />
      </Field>

      {asset ? (
        <div className="panel flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{asset.ticker}</p>
            <p className="text-sm text-muted truncate">{asset.name}</p>
          </div>
          {asset.price == null ? <span className="tag-danger">Sem cotação</span> : <Money value={asset.price} className="font-semibold" />}
          <button type="button" className="link text-sm" onClick={() => setForm({ ...form, ticker: '' })}>Trocar</button>
        </div>
      ) : searchText.trim().length >= 2 && (
        searching ? <SkeletonRows rows={2} /> : search.isError ? (
          <p className="text-danger">Não consegui consultar o provedor de cotações. Tente de novo em instantes.</p>
        ) : !search.data?.length ? (
          <p className="text-muted">Nenhum ativo encontrado para “{searchText.trim()}”.</p>
        ) : (
          <ul className="frame bg-card max-h-56 overflow-y-auto divide-y divide-line">
            {search.data.map((a) => (
              <li key={a.ticker}>
                <button type="button" className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-card-2" onClick={() => setForm({ ...form, ticker: a.ticker })}>
                  <span className="font-semibold w-20 shrink-0">{a.ticker}</span>
                  <span className="flex-1 truncate text-sm text-muted">{a.name}{a.subType === 'fi-agro' ? ' (Fiagro)' : ''}</span>
                  <span className="num text-sm">{a.price == null ? 'Sem cotação' : brl(a.price)}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantidade">
          <Input type="number" step="0.00000001" min="0.00000001" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        </Field>
        <Field label="Data">
          <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </Field>
      </div>
      {asset?.price != null && Number(form.quantity) > 0 && (
        <p>Total estimado pela cotação atual: <strong className="num">{brl(asset.price * Number(form.quantity))}</strong></p>
      )}
      <button className="btn-primary w-[calc(100%-4px)]" disabled={create.isPending || asset?.price == null}>
        {create.isPending ? 'Registrando…' : form.type === 'BUY' ? 'Registrar compra' : 'Registrar venda'}
      </button>
    </form>
  );
}
