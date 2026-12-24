package br.com.investia.identity.application;

import br.com.investia.identity.domain.User;
import br.com.investia.identity.infrastructure.jpa.RefreshTokenJpaRepository;
import br.com.investia.identity.infrastructure.jpa.RefreshTokenRecord;
import br.com.investia.identity.infrastructure.jpa.UserJpaRepository;
import br.com.investia.shared.audit.AuditService;
import br.com.investia.shared.domain.ApiException;
import br.com.investia.shared.web.ClientIp;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SessionServiceTest {

    private final RefreshTokenJpaRepository repository = mock(RefreshTokenJpaRepository.class);
    private final UserJpaRepository users = mock(UserJpaRepository.class);
    private static final ClientIp.Address FROM = new ClientIp.Address("203.0.113.9", 50123);

    private final AccessLogService accessLog = mock(AccessLogService.class);
    private final TokenGenerator tokens = new TokenGenerator();
    private final UUID userId = UUID.randomUUID();
    private final Instant now = Instant.now();
    private SessionService sessions;

    @BeforeEach
    void setUp() {
        when(users.findById(userId)).thenReturn(Optional.of(User.builder().id(userId).email("a@b.c").build()));
        sessions = new SessionService(repository, users, new JwtService("", 5), tokens,
                new SessionPolicy(15, 12), mock(AuditService.class), accessLog);
    }

    private RefreshTokenRecord stored(Instant startedAt, Instant expiresAt, Instant revokedAt, Instant rotatedAt) {
        RefreshTokenRecord record = RefreshTokenRecord.builder().id(UUID.randomUUID()).userId(userId)
                .sessionId(UUID.randomUUID()).sessionStartedAt(startedAt).expiresAt(expiresAt)
                .revokedAt(revokedAt).rotatedAt(rotatedAt).build();
        when(repository.findByTokenHash(tokens.sha256("t"))).thenReturn(Optional.of(record));
        return record;
    }

    private RefreshTokenRecord lastSaved() {
        ArgumentCaptor<RefreshTokenRecord> saved = ArgumentCaptor.forClass(RefreshTokenRecord.class);
        verify(repository, org.mockito.Mockito.atLeastOnce()).save(saved.capture());
        return saved.getValue();
    }

    @Test
    void renovarTrocaOTokenEMantemASessao() {
        RefreshTokenRecord old = stored(now, now.plusSeconds(60), null, null);
        assertThat(sessions.renew("t", FROM).refreshToken()).isNotEqualTo("t");
        assertThat(old.getRotatedAt()).isNotNull();
        verify(accessLog).record(eq(userId), eq(old.getSessionId()), eq(FROM), any());
        assertThat(lastSaved().getSessionId()).isEqualTo(old.getSessionId());
        assertThat(Duration.between(now, lastSaved().getExpiresAt()).toMinutes()).isBetween(19L, 20L);
    }

    @Test
    void sessaoParadaOuEncerradaPedeLogin() {
        stored(now.minusSeconds(3600), now.minusSeconds(1), null, null);
        assertThatThrownBy(() -> sessions.renew("t", FROM)).isInstanceOf(ApiException.class);
        stored(now, now.plusSeconds(60), now, null);
        assertThatThrownBy(() -> sessions.renew("t", FROM)).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> sessions.renew(null, FROM)).isInstanceOf(ApiException.class);
        verify(repository, never()).save(any());
    }

    @Test
    void usoContinuoNaoPassaDaDuracaoMaxima() {
        Instant started = now.minus(Duration.ofHours(12)).plusSeconds(120);
        stored(started, now.plusSeconds(60), null, null);
        sessions.renew("t", FROM);
        assertThat(lastSaved().getExpiresAt()).isEqualTo(started.plus(Duration.ofHours(12)));
    }

    @Test
    void duasAbasJuntasRenovamMasReusoTardioDerrubaTudo() {
        stored(now, now.plusSeconds(600), now.minusSeconds(3), now.minusSeconds(3));
        assertThat(sessions.renew("t", FROM).body().accessToken()).isNotBlank();
        verify(repository, never()).revokeAllByUserId(any(), any());

        stored(now, now.plusSeconds(600), now.minusSeconds(60), now.minusSeconds(60));
        assertThatThrownBy(() -> sessions.renew("t", FROM)).isInstanceOf(ApiException.class);
        verify(repository).revokeAllByUserId(eq(userId), any());
    }
}
