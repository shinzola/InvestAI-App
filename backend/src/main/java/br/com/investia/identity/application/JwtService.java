package br.com.investia.identity.application;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import lombok.extern.slf4j.Slf4j;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

/** Emissão e verificação de JWT de acesso (HS256). */
@Slf4j
@Service
public class JwtService {

    private static final int MIN_BYTES = 32;

    private final SecretKey key;
    private final Duration accessTtl;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.access-ttl-minutes:15}") long accessTtlMinutes) {
        this.key = Keys.hmacShaKeyFor(signingKey(secret));
        this.accessTtl = Duration.ofMinutes(accessTtlMinutes);
    }

    /**
     * Sem segredo próprio, sorteia um a cada início. Um valor padrão no repositório
     * permitiria a qualquer pessoa assinar um login válido. O efeito de reiniciar é
     * pequeno: a sessão se renova sozinha pelo refresh token, que fica no banco.
     */
    private static byte[] signingKey(String secret) {
        byte[] bytes = secret == null ? new byte[0] : secret.trim().getBytes(StandardCharsets.UTF_8);
        if (bytes.length >= MIN_BYTES && !secret.trim().startsWith("troque-este-segredo")) {
            return bytes;
        }
        log.warn("JWT_SECRET ausente, curto ou de exemplo: usando uma chave aleatória até o próximo reinício. "
                + "Defina JWT_SECRET com 32 bytes ou mais, sobretudo com mais de uma instância.");
        byte[] random = new byte[MIN_BYTES];
        new SecureRandom().nextBytes(random);
        return random;
    }

    /** subject = user id (usado pelo filtro de autenticação). */
    public String generateAccessToken(UUID userId, String email) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId.toString())
                .claim("email", email)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(accessTtl)))
                .signWith(key)
                .compact();
    }

    /** Lança JwtException se inválido/expirado. */
    public Claims parse(String token) {
        return Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload();
    }

    public Duration accessTtl() {
        return accessTtl;
    }
}
