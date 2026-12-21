-- =====================================================================
-- InvestIA — V10: consumo de tokens do provedor de IA da plataforma
-- =====================================================================
-- A chave do provedor é da plataforma (variável de ambiente), não do
-- cliente. Estas tabelas medem o consumo de cada usuário para aplicar
-- cota e, no futuro, cobrança por uso.

CREATE TABLE IF NOT EXISTS ai_usage (
    id                UUID PRIMARY KEY,
    user_id           UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    model             VARCHAR(120) NOT NULL,
    prompt_tokens     INTEGER     NOT NULL DEFAULT 0,
    completion_tokens INTEGER     NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created
    ON ai_usage (user_id, created_at DESC);

-- Cota mensal de tokens por usuário. Sem linha, vale o padrão do sistema.
CREATE TABLE IF NOT EXISTS ai_quota (
    user_id        UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    monthly_tokens BIGINT      NOT NULL,
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
