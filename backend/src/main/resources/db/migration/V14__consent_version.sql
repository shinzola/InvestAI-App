-- Versão dos termos aceita no cadastro: prova qual texto o titular leu (LGPD, art. 8º).
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS terms_version VARCHAR(20);
