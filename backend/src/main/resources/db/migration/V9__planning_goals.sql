-- =====================================================================
-- InvestIA — V9: planejamento integrado às metas
-- =====================================================================

-- Um aporte em meta também é um gasto do mês: entra no planejamento e
-- reduz a sobra para aportar. A coluna liga o gasto à meta de origem.
ALTER TABLE planned_expenses
    ADD COLUMN IF NOT EXISTS goal_id UUID REFERENCES goals (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ix_planned_goal ON planned_expenses (goal_id);
