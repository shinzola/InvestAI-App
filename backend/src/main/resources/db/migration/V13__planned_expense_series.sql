-- =====================================================================
-- InvestIA — V13: gasto fixo repetido por vários meses (parcelas/séries)
-- =====================================================================

-- Um gasto fixo pode valer por 1 a 12 meses (parcelamento, empréstimo).
-- Cada mês gera uma linha própria, ligada pela mesma série.
ALTER TABLE planned_expenses
    ADD COLUMN IF NOT EXISTS series_id          UUID NULL,
    ADD COLUMN IF NOT EXISTS installment_number INT NULL,
    ADD COLUMN IF NOT EXISTS installment_total  INT NULL;

CREATE INDEX IF NOT EXISTS ix_planned_series ON planned_expenses (user_id, series_id);
