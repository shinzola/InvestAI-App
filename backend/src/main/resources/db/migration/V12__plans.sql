-- Planos comerciais e modo de uso.
-- FREE é o padrão: quem se cadastra entra no gratuito e pode subir para PRO.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS plan VARCHAR(20) NOT NULL DEFAULT 'FREE',
    ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP WITH TIME ZONE NULL;

-- BASIC: só controle de gastos. ADVANCED: divide gastos e investe as sobras.
ALTER TABLE user_profiles
    ADD COLUMN IF NOT EXISTS experience_level VARCHAR(20) NOT NULL DEFAULT 'BASIC';

COMMENT ON COLUMN users.plan IS 'FREE | PRO | PRO_ANNUAL';
COMMENT ON COLUMN users.plan_expires_at IS 'Fim do período pago; nulo no gratuito ou sem expiração';
COMMENT ON COLUMN user_profiles.experience_level IS 'BASIC (controle de gastos) | ADVANCED (gastos + investimentos)';

CREATE INDEX IF NOT EXISTS idx_users_plan ON users (plan);
