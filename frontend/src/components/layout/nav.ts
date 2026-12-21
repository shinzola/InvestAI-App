import type { IconName } from '../../lib/pixel/icons';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  group: 'dia' | 'crescer' | 'apoio';
  advancedOnly?: boolean;
  keywords?: string;
}

export const NAV_GROUPS: { id: NavItem['group']; label: string }[] = [
  { id: 'dia', label: 'Dia a dia' },
  { id: 'crescer', label: 'Fazer crescer' },
  { id: 'apoio', label: 'Apoio' },
];

export const NAV: NavItem[] = [
  { to: '/app', label: 'Início', icon: 'house', group: 'dia', keywords: 'vila home painel dashboard' },
  { to: '/app/transactions', label: 'Entradas', icon: 'coin', group: 'dia', keywords: 'receita salário renda' },
  { to: '/app/planning', label: 'Planejamento', icon: 'calendar', group: 'dia', keywords: 'gastos contas despesas calendário orçamento' },
  { to: '/app/goals', label: 'Metas', icon: 'sprout', group: 'crescer', advancedOnly: true, keywords: 'objetivos simulador juros' },
  { to: '/app/portfolio', label: 'Carteira', icon: 'chart', group: 'crescer', advancedOnly: true, keywords: 'ações fii investimentos ativos proventos dividendos' },
  { to: '/app/chat', label: 'Assistente', icon: 'robot', group: 'apoio', keywords: 'ia chat fatura' },
  { to: '/app/reports', label: 'Relatórios', icon: 'scroll', group: 'apoio', keywords: 'csv pdf darf imposto' },
  { to: '/app/settings', label: 'Ajustes', icon: 'gear', group: 'apoio', keywords: 'perfil conta banco cartão categoria plano privacidade' },
];

export interface QuickAction {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  to: string;
  advancedOnly?: boolean;
  keywords?: string;
}

/** Ações do botão "Lançar": abrem o formulário na própria página do módulo. */
export const QUICK_ACTIONS: QuickAction[] = [
  { id: 'gasto', label: 'Novo gasto', hint: 'Conta, compra ou parcela', icon: 'calendar', to: '/app/planning?novo=1', keywords: 'despesa pagar conta' },
  { id: 'entrada', label: 'Nova entrada', hint: 'Salário, extra ou aporte', icon: 'coin', to: '/app/transactions?novo=1', keywords: 'receita salário' },
  { id: 'meta', label: 'Plantar uma meta', hint: 'Reserva, viagem, imóvel', icon: 'sprout', to: '/app/goals?novo=1', advancedOnly: true, keywords: 'objetivo criar' },
  { id: 'operacao', label: 'Nova operação', hint: 'Compra ou venda de ativo', icon: 'chart', to: '/app/portfolio?novo=1', advancedOnly: true, keywords: 'ação fii comprar vender' },
  { id: 'conta', label: 'Cadastrar conta', hint: 'Banco, carteira ou cartão', icon: 'chest', to: '/app/settings?aba=contas', keywords: 'banco cartão' },
];
