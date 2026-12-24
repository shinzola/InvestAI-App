package br.com.investia.identity.application;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;

/** O segredo que ficou público no repositório nunca pode assinar um login aceito. */
class JwtServiceTest {

    private static final String PUBLIC_SECRET = "troque-este-segredo-por-uma-string-aleatoria-de-pelo-menos-32-bytes";

    @Test
    void recusaTokenAssinadoComOSegredoDeExemplo() {
        String forged = Jwts.builder().subject(UUID.randomUUID().toString())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(PUBLIC_SECRET.getBytes(StandardCharsets.UTF_8))).compact();
        for (String configured : new String[]{PUBLIC_SECRET, "", "curto"}) {
            JwtService jwt = new JwtService(configured, 15);
            assertThrows(RuntimeException.class, () -> jwt.parse(forged), "segredo: " + configured);
        }
    }
}
