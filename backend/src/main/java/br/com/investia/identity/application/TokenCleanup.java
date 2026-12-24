package br.com.investia.identity.application;

import br.com.investia.identity.infrastructure.jpa.PasswordResetJpaRepository;
import br.com.investia.identity.infrastructure.jpa.RefreshTokenJpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/** Apaga sessões e pedidos de senha vencidos: não servem para nada além de vazar. */
@Component
@RequiredArgsConstructor
public class TokenCleanup {

    private final RefreshTokenJpaRepository refreshTokens;
    private final PasswordResetJpaRepository passwordResets;

    @Scheduled(cron = "0 30 4 * * *", zone = "America/Sao_Paulo")
    @Transactional
    public void removeExpired() {
        Instant now = Instant.now();
        refreshTokens.deleteByExpiresAtBefore(now);
        passwordResets.deleteByExpiresAtBefore(now);
    }
}
