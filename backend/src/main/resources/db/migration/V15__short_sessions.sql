-- Sessões curtas: cada renovação pertence a uma sessão com início e fim conhecidos.
-- As sessões antigas valiam 30 dias; são encerradas e todos entram de novo uma vez.
DELETE FROM refresh_tokens;

ALTER TABLE refresh_tokens
    ADD COLUMN IF NOT EXISTS session_id         UUID        NOT NULL,
    ADD COLUMN IF NOT EXISTS session_started_at TIMESTAMPTZ NOT NULL,
    ADD COLUMN IF NOT EXISTS rotated_at         TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_refresh_tokens_session ON refresh_tokens (session_id);
