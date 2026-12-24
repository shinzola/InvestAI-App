package br.com.investia.identity.application;

import br.com.investia.shared.web.ClientIp;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

/**
 * Registros de acesso à aplicação: data, hora, IP e porta (Marco Civil da Internet, art. 15).
 *
 * A lei manda guardar por 6 meses, inclusive depois de a conta ser excluída, e só entregar com
 * ordem judicial. Por isso não há tela nem rota que os mostre a terceiros; o titular os recebe
 * na exportação dos dados dele.
 */
@Service
@RequiredArgsConstructor
public class AccessLogService {

    static final int RETENTION_MONTHS = 6;

    private final JdbcTemplate jdbc;

    /** Uma linha por sessão e endereço; cada renovação da sessão estende o horário final. */
    public void record(UUID userId, UUID sessionId, ClientIp.Address from, Instant now) {
        jdbc.update("""
                INSERT INTO access_logs (user_id, session_id, ip, port, first_seen_at, last_seen_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (session_id, ip) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at
                """, userId, sessionId, from.ip(), from.port(), Timestamp.from(now), Timestamp.from(now));
    }

    /** Cumprido o prazo, o IP deixa de ter motivo para ser guardado, aqui e na auditoria. */
    @Scheduled(cron = "0 40 4 * * *", zone = "America/Sao_Paulo")
    @Transactional
    public void removeExpired() {
        Timestamp limit = Timestamp.from(limit(Instant.now()));
        jdbc.update("DELETE FROM access_logs WHERE last_seen_at < ?", limit);
        jdbc.update("UPDATE audit_logs SET ip = NULL WHERE ip IS NOT NULL AND created_at < ?", limit);
    }

    static Instant limit(Instant now) {
        return now.atOffset(ZoneOffset.UTC).minusMonths(RETENTION_MONTHS).toInstant();
    }
}
