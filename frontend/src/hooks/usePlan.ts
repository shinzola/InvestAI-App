import { useQuery } from '@tanstack/react-query';
import { planApi } from '../services/endpoints';
import type { PlanInfo } from '../types';

/** Plano contratado, limites e consumo. */
export function usePlan() {
  const query = useQuery({
    queryKey: ['plan'],
    queryFn: () => planApi.current().then((r) => r.data),
    staleTime: 60_000,
  });
  const plan: PlanInfo | undefined = query.data;
  return {
    ...query,
    plan,
    isPro: plan?.paid ?? false,
    canPdf: plan?.pdfReports ?? false,
    canInvoice: plan?.invoiceImport ?? false,
    canCloudAi: plan?.cloudAi ?? false,
    /** 0 = ilimitado */
    maxAccounts: plan?.maxAccounts ?? 0,
    maxGoals: plan?.maxGoals ?? 0,
  };
}
