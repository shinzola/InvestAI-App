import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'pixelarticons/react';
import { earningsApi, portfolioApi } from '../../services/endpoints';
import { Card, EmptyState, ErrorState, Figures, Skeleton, SkeletonRows } from '../ui/Card';
import { brl, Field, Input, Modal, Money, Select } from '../ui/Form';
import { Meter } from '../ui/Progress';
import { useToast } from '../ui/Toast';
import { problemDetailMessage } from '../../services/api';
import { DIVIDEND_TYPE_LABELS } from '../../lib/labels';
import { formatDate, perUnit, todayInput } from '../../utils/format';

export function EarningsTab() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);

  const history = useQuery({ queryKey: ['earnings'], queryFn: () => earningsApi.list().then((r) => r.data) });
  const summary = useQuery({ queryKey: ['earnings-summary'], queryFn: () => earningsApi.summary().then((r) => r.data) });
  const estimate = useQuery({
    queryKey: ['portfolio-dividend-estimate'],
    queryFn: () => portfolioApi.dividendEstimate().then((r) => r.data),
    staleTime: 5 * 60_000,
  });

  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => earningsApi.create(body),
    onSuccess: () => { notify('success', 'Provento registrado · +15 XP'); void qc.invalidateQueries(); setOpen(false); },
    onError: (e) => notify('error', problemDetailMessage(e)),
  });

  const s = summary.data;
  return (
    <div className="space-y-5">
      <Figures
        items={[
          { label: 'Média mensal em 12 meses', value: brl(s?.averageLast12m ?? 0), hint: `Recebido: ${brl(s?.totalLast12m ?? 0)}` },
          { label: 'Projeção para 12 meses', value: brl(s?.projectionNext12m ?? 0) },
          { label: 'Falta para viver de renda', value: brl(s?.missingForDesiredIncome ?? 0), hint: `Objetivo: ${brl(s?.desiredMonthlyIncome ?? 0)} por mês` },
        ]}
      />
      {(s?.desiredMonthlyIncome ?? 0) > 0 && (
        <Card title="Quanto da renda desejada já está coberto" action={<span className="figure text-2xl">{s!.coveragePct.toLocaleString('pt-BR')}%</span>}>
          <Meter pct={s!.coveragePct} tone="coin" blocks={30} label="Cobertura da renda desejada" />
        </Card>
      )}

      <Card title="Estimativa mensal por ativo">
        {estimate.isLoading ? <Skeleton className="h-24" /> : estimate.isError ? <ErrorState onRetry={() => void estimate.refetch()} /> : !estimate.data?.positions.length ? (
          <p className="text-muted">Adicione ações ou fundos à carteira para estimar os proventos.</p>
        ) : (
          <>
            <p><span className="figure text-4xl">{brl(estimate.data.estimatedMonthlyTotal)}</span> <span className="text-muted">por mês, se o último pagamento se repetir</span></p>
            <div className="relative overflow-x-auto mt-4">
              <table className="table">
                <thead><tr><th>Ativo</th><th className="right max-sm:hidden">Quantidade</th><th className="right">Último por cota</th><th className="right max-sm:hidden">Pago em</th><th className="right">Estimativa</th></tr></thead>
                <tbody>
                  {estimate.data.positions.map((item) => (
                    <tr key={item.assetId}>
                      <td className="font-semibold">{item.ticker}</td>
                      <td className="right max-sm:hidden">{item.quantity.toLocaleString('pt-BR')}</td>
                      <td className="right">{item.lastPaymentPerUnit == null ? 'Sem dado' : perUnit(item.lastPaymentPerUnit)}</td>
                      <td className="right max-sm:hidden">{item.lastPaymentDate ? formatDate(item.lastPaymentDate) : 'Sem dado'}</td>
                      <td className="right font-semibold">{item.estimatedMonthly == null ? 'Indisponível' : brl(item.estimatedMonthly)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted mt-3 max-w-[75ch]">
              {estimate.data.basis} Não é garantia de pagamentos futuros, e alguns ativos podem não ter dados no provedor.
              {estimate.data.positions.some((item) => item.estimatedMonthly == null) && ' Para ampliar a cobertura de fundos, configure BRAPI_TOKEN no backend.'}
            </p>
          </>
        )}
      </Card>

      <Card title="Proventos recebidos" action={<button type="button" className="btn" onClick={() => setOpen(true)}><Plus aria-hidden /> Registrar provento</button>}>
        {history.isLoading ? <SkeletonRows /> : history.isError ? <ErrorState onRetry={() => void history.refetch()} /> : !history.data?.length ? (
          <EmptyState icon="coins" title="Nenhum provento registrado" subtitle="Registre dividendos e rendimentos para acompanhar sua renda passiva." />
        ) : (
          <table className="table">
            <thead><tr><th>Data</th><th>Ativo</th><th className="max-sm:hidden">Tipo</th><th className="right">Líquido</th></tr></thead>
            <tbody>
              {history.data.map((d) => (
                <tr key={d.id}>
                  <td>{formatDate(d.date)}</td>
                  <td className="font-semibold">{d.ticker ?? 'Sem ativo'}<span className="block sm:hidden text-sm font-normal text-muted">{DIVIDEND_TYPE_LABELS[d.type] ?? d.type}</span></td>
                  <td className="max-sm:hidden text-muted">{DIVIDEND_TYPE_LABELS[d.type] ?? d.type}</td>
                  <td className="right font-semibold"><Money value={d.netAmount} signed /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal open={open} title="Registrar provento" onClose={() => setOpen(false)}>
        <DividendForm onSubmit={(v) => create.mutate(v)} pending={create.isPending} />
      </Modal>
    </div>
  );
}

function DividendForm({ onSubmit, pending }: { onSubmit: (v: Record<string, unknown>) => void; pending: boolean }) {
  const assets = useQuery({ queryKey: ['assets'], queryFn: () => portfolioApi.assets().then((r) => r.data) });
  const [form, setForm] = useState({ assetId: '', type: 'DIVIDENDO', amount: '', withholdingTax: '0', date: todayInput() });
  if (assets.isSuccess && assets.data.length === 0) {
    return <EmptyState icon="chart" title="Nenhum ativo na carteira" subtitle="Registre uma operação antes de lançar o provento." />;
  }
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit({ ...form, withholdingTax: form.withholdingTax || '0' }); }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Ativo">
          <Select required value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })}>
            <option value="">Selecione</option>
            {assets.data?.map((a) => <option key={a.id} value={a.id}>{a.ticker}</option>)}
          </Select>
        </Field>
        <Field label="Tipo">
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {Object.entries(DIVIDEND_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Valor bruto (R$)">
          <Input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </Field>
        <Field label="IR retido (R$)">
          <Input type="number" step="0.01" min="0" value={form.withholdingTax} onChange={(e) => setForm({ ...form, withholdingTax: e.target.value })} />
        </Field>
      </div>
      <Field label="Data">
        <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
      </Field>
      <button className="btn-primary w-[calc(100%-4px)]" disabled={pending}>{pending ? 'Salvando…' : 'Salvar provento'}</button>
    </form>
  );
}
