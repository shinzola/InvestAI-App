import { useAuth } from '../contexts/AuthContext';
import type { ExperienceLevel } from '../types';

/**
 * Modo de uso do produto.
 *
 * BASIC: o usuário só quer manter o controle dos gastos — a navegação fica
 * enxuta e o dashboard fala de despesas e sobra.
 * ADVANCED: ele quer dividir os gastos e investir as sobras — metas, carteira,
 * proventos e aportes entram na interface.
 */
export function useExperience() {
  const { profile } = useAuth();
  const level: ExperienceLevel = profile?.experienceLevel ?? 'BASIC';
  return {
    level,
    isAdvanced: level === 'ADVANCED',
    isBasic: level === 'BASIC',
  };
}
