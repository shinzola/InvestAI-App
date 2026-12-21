import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, Lock } from 'pixelarticons/react';
import { reportsApi, taxApi } from '../services/endpoints';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui/Card';
import { brl, Money } from '../components/ui/Form';
import { Icon } from '../components/pixel/Sprite';
import { useToast } from '../components/ui/Toast';
import { problemDetailMessage } from '../services/api';
import { downloadBlob } from '../lib/download';
import { usePlan } from '../hooks/usePlan';
import { clsx } from 'clsx';

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2024, i, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''));

export function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);
  const { notify } = useToast();
  const { canPdf } = usePlan();

  const darf = useQuery({ queryKey: ['darf', year, month], queryFn: () => taxApi.darf(year, month).then((r) => r.data) });
  const items = darf.data?.items ?? [];
  const label = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const exportExpenses = async (format: 'csv' | 'pdf') => {
    setExporting(format);
    try {
      const { data } = await reportsApi.expenses(year, month, format);
      downloadBlob(data, `gastos-${year}-${String(month).padStart(2, '0')}.${format}`);
      notify('success', `Relatório ${format.toUpperCase()} gerado`);
    } catch (e) {
      notify('error', problemDetailMessage(e));
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Relatórios" subtitle="Escolha o mês, baixe os gastos e confira se há imposto a pagar." />

      <section className="card" aria-label="Mês do relatório">
        <div className="flex items-center gap-2 mb-3">
          <button type="button" className="btn !px-2" onClick={() => setYear(year - 1)} aria-label="Ano anterior"><ChevronLeft aria-hidden /></button>
          <span className="figure text-2xl w-16 text-center" aria-live="polite">{year}</span>
          <button type="button" className="btn !px-2" onClick={() => setYear(year + 1)} aria-label="Próximo ano"><ChevronRight aria-hidden /></button>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2" role="group" aria-label="Mês">
          {MONTHS.map((name, i) => (
            <button key={name} type="button" aria-pressed={month === i + 1} onClick={() => setMonth(i + 1)} className="choice !p-2 !text-center font-semibold capitalize">{name}</button>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-start">
        <Card title="Gastos do mês">
          <p className="text-muted">Lançamentos e gastos planejados de {label}.</p>
          <ul className="mt-4 space-y-3">
            {([
              { format: 'csv', title: 'Planilha CSV', text: 'Abre no Excel e no Google Planilhas', locked: false, icon: 'folder' },
              { format: 'pdf', title: 'Documento PDF', text: canPdf ? 'Pronto para imprimir ou enviar' : 'Faz parte do plano Pro', locked: !canPdf, icon: 'scroll' },
            ] as const).map((o) => (
              <li key={o.format} className="flex items-center gap-3">
                <Icon name={o.icon} size={32} className={clsx(o.locked && 'grayscale')} />
                <span className="flex-1 min-w-0"><span className="block font-semibold">{o.title}</span><span className="block text-sm text-muted">{o.text}</span></span>
                <button type="button" className="btn" onClick={() => exportExpenses(o.format)} disabled={exporting !== null || o.locked} aria-label={`Baixar ${o.title}`}>
                  {o.locked ? <Lock aria-hidden /> : <Download aria-hidden />} {exporting === o.format ? 'Gerando…' : 'Baixar'}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Imposto sobre vendas (DARF)" action={items.length > 0 && <span className="figure text-2xl">{brl(darf.data?.totalTaxDue ?? 0)}</span>}>
          {darf.isLoading ? <Skeleton className="h-32" /> : darf.isError ? <ErrorState onRetry={() => void darf.refetch()} /> : items.length === 0 ? (
            <EmptyState icon="shield" title={`Nada a apurar em ${label}`} subtitle="Quando você vender ativos de renda variável, o cálculo do DARF aparece aqui." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className="table">
                <thead><tr><th>Descrição</th><th>Código</th><th className="right">Base</th><th className="right">Imposto</th><th className="right">Situação</th></tr></thead>
                <tbody>
                  {items.map((i, idx) => (
                    <tr key={`${i.darfCode}-${idx}`}>
                      <td className="font-semibold">{i.description}</td>
                      <td className="text-muted">{i.darfCode}</td>
                      <td className="right"><Money value={i.taxableAmount} /></td>
                      <td className="right font-semibold"><Money value={i.taxAmount} /></td>
                      <td className="right text-muted">{i.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
