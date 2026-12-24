package br.com.investia.identity.application;

import br.com.investia.identity.api.dto.AuthDtos.TokenResponse;
import br.com.investia.identity.domain.User;
import br.com.investia.identity.infrastructure.jpa.RefreshTokenJpaRepository;
import br.com.investia.identity.infrastructure.jpa.RefreshTokenRecord;
import br.com.investia.identity.infrastructure.jpa.UserJpaRepository;
import br.com.investia.shared.audit.AuditService;
import br.com.investia.shared.domain.ApiException;
import br.com.investia.shared.web.ClientIp;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Abre, renova e encerra sessões. O refresh token só sai daqui para um cookie HttpOnly. */
@Service
@RequiredArgsConstructor
public class SessionService {

    /** Abas abertas ao mesmo tempo renovam com o mesmo cookie; isso não é roubo de token. */
    static final Duration ROTATION_GRACE = Duration.ofSeconds(20);

    private final RefreshTokenJpaRepository refreshTokens;
    private final UserJpaRepository users;
    private final JwtService jwtService;
    private final TokenGenerator tokens;
    private final SessionPolicy policy;
    private final AuditService audit;
    private final AccessLogService accessLog;

    public record Session(TokenResponse body, String refreshToken) {
    }

    @Transactional
    public Session open(User user, ClientIp.Address from) {
        return issue(user, UUID.randomUUID(), Instant.now(), Instant.now(), from);
    }

    /** O erro não desfaz a transação: o reuso de um token precisa derrubar todas as sessões. */
    @Transactional(noRollbackFor = ApiException.class)
    public Session renew(String refreshToken, ClientIp.Address from) {
        Instant now = Instant.now();
        RefreshTokenRecord stored = blank(refreshToken) ? null
                : refreshTokens.findByTokenHash(tokens.sha256(refreshToken)).orElse(null);
        if (stored == null || !stored.getExpiresAt().isAfter(now)) {
            throw expired();
        }
        if (stored.getRevokedAt() != null) {
            if (stored.getRotatedAt() == null) {
                throw expired(); // encerrada por saída ou troca de senha
            }
            if (stored.getRotatedAt().plus(ROTATION_GRACE).isBefore(now)) {
                refreshTokens.revokeAllByUserId(stored.getUserId(), now);
                audit.record(stored.getUserId(), "REFRESH_TOKEN_REUSE", "refresh_tokens", stored.getId(), from.ip(), null);
                throw expired();
            }
        } else {
            stored.setRevokedAt(now);
            stored.setRotatedAt(now);
            refreshTokens.save(stored);
        }
        User user = users.findById(stored.getUserId()).orElseThrow(SessionService::expired);
        return issue(user, stored.getSessionId(), stored.getSessionStartedAt(), now, from);
    }

    @Transactional
    public void close(String refreshToken) {
        if (!blank(refreshToken)) {
            refreshTokens.findByTokenHash(tokens.sha256(refreshToken))
                    .ifPresent(t -> refreshTokens.revokeSession(t.getSessionId(), Instant.now()));
        }
    }

    private Session issue(User user, UUID sessionId, Instant startedAt, Instant now, ClientIp.Address from) {
        accessLog.record(user.getId(), sessionId, from, now);
        String refresh = tokens.newOpaqueToken();
        refreshTokens.save(RefreshTokenRecord.builder()
                .userId(user.getId())
                .tokenHash(tokens.sha256(refresh))
                .sessionId(sessionId)
                .sessionStartedAt(startedAt)
                .expiresAt(policy.expiry(startedAt, now, jwtService.accessTtl()))
                .build());
        return new Session(new TokenResponse(
                jwtService.generateAccessToken(user.getId(), user.getEmail()),
                jwtService.accessTtl().toMinutes(),
                policy.idle().toMinutes()), refresh);
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank() || value.length() > 200;
    }

    private static ApiException expired() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Sessão encerrada. Entre de novo");
    }
}
