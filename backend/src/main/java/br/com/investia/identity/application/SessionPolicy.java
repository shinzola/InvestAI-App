package br.com.investia.identity.application;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Quanto dura uma sessão. O navegador recebe o tempo de inatividade daqui. */
@Component
public class SessionPolicy {

    private final Duration idle;
    private final Duration max;

    public SessionPolicy(@Value("${app.session.idle-minutes:15}") long idleMinutes,
                         @Value("${app.session.max-hours:12}") long maxHours) {
        this.idle = Duration.ofMinutes(Math.max(1, idleMinutes));
        this.max = Duration.ofHours(Math.max(1, maxHours));
    }

    public Duration idle() {
        return idle;
    }

    /**
     * A sessão vence se ficar parada, e sempre ao atingir a duração máxima. A tela só renova
     * perto do fim do token de acesso, por isso a validade dele entra na conta.
     */
    public Instant expiry(Instant startedAt, Instant now, Duration accessTtl) {
        Instant byIdle = now.plus(idle).plus(accessTtl);
        Instant byMax = startedAt.plus(max);
        return byIdle.isBefore(byMax) ? byIdle : byMax;
    }
}
