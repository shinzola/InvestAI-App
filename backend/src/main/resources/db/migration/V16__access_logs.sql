-- Registros de acesso à aplicação, guardados por 6 meses (Marco Civil da Internet, art. 15).
-- Sem chave estrangeira de propósito: a obrigação continua depois que a conta é excluída.
CREATE TABLE access_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID        NOT NULL,
    session_id    UUID        NOT NULL,
    ip            VARCHAR(64) NOT NULL,
    port          INTEGER,
    first_seen_at TIMESTAMPTZ NOT NULL,
    last_seen_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_access_session_ip UNIQUE (session_id, ip)
);
CREATE INDEX ix_access_user ON access_logs (user_id);
CREATE INDEX ix_access_last_seen ON access_logs (last_seen_at);
