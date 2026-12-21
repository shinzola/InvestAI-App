-- Dados coletados no cadastro da landing page.
-- Todos opcionais: o cadastro continua funcionando só com nome, e-mail e senha.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS phone VARCHAR(32) NULL,
    ADD COLUMN IF NOT EXISTS birth_date DATE NULL,
    ADD COLUMN IF NOT EXISTS country VARCHAR(2) NULL,
    ADD COLUMN IF NOT EXISTS marketing_opt_in BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN users.phone IS 'Telefone com DDD, formato livre';
COMMENT ON COLUMN users.birth_date IS 'Data de nascimento (usada para idade e conteúdo)';
COMMENT ON COLUMN users.country IS 'ISO 3166-1 alpha-2, ex.: BR';
COMMENT ON COLUMN users.marketing_opt_in IS 'Consentimento para comunicações de marketing (LGPD)';
