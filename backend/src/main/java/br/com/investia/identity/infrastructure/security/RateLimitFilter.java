package br.com.investia.identity.infrastructure.security;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import br.com.investia.shared.web.ClientIp;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;

/**
 * Rate limiting por IP com janela fixa no Redis: 1 minuto no uso comum e uma
 * janela maior nas rotas que conferem senha.
 * Chave: ratelimit:{bucket}:{ip}:{janela}
 */
@Component
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {

    private static final String GENERAL = "general";
    private static final String AUTH = "auth";

    private final StringRedisTemplate redis;

    @Value("${app.ratelimit.default-per-minute:120}")
    private int defaultLimit;

    @Value("${app.ratelimit.auth-attempts:10}")
    private int authLimit;

    @Value("${app.ratelimit.auth-window-minutes:10}")
    private int authWindowMinutes;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String bucket = isSensitive(request) ? AUTH : GENERAL;
        int limit = AUTH.equals(bucket) ? authLimit : defaultLimit;
        long windowSeconds = AUTH.equals(bucket) ? authWindowMinutes * 60L : 60L;
        long now = Instant.now().getEpochSecond();
        long window = now / windowSeconds;
        String key = "ratelimit:%s:%s:%s".formatted(bucket, ClientIp.of(request), window);

        Long count = redis.opsForValue().increment(key);
        if (count != null && count == 1L) {
            redis.expire(key, Duration.ofSeconds(windowSeconds + 60));
        }
        if (count != null && count > limit) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            long wait = windowSeconds - now % windowSeconds;
            response.setHeader("Retry-After", String.valueOf(wait));
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, AUTH.equals(bucket)
                    ? "Muitas tentativas. Aguarde " + (wait + 59) / 60 + " min e tente de novo"
                    : "Muitas requisições. Aguarde um instante e tente de novo");
            response.getWriter().write(
                    "{\"title\":\"Too Many Requests\",\"status\":429,\"detail\":\"%s\"}"
                            .formatted(pd.getDetail()));
            return;
        }
        chain.doFilter(request, response);
        if (AUTH.equals(bucket) && response.getStatus() < 400 && checksPassword(request)) {
            // senha certa não é tentativa de invasão: quem entra várias vezes por dia não é barrado
            redis.opsForValue().decrement(key);
        }
    }

    /** Cadastro e recuperação de senha contam sempre, para não serem usados em massa. */
    private static boolean checksPassword(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri.equals("/api/v1/auth/login") || uri.startsWith("/api/v1/users/me");
    }

    /** Rotas que conferem senha: são o alvo de quem tenta adivinhar. */
    private static boolean isSensitive(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (uri.startsWith("/api/v1/auth/")) {
            // renovar e sair usam um token aleatório de 256 bits: não há o que adivinhar
            return !uri.startsWith("/api/v1/auth/refresh") && !uri.startsWith("/api/v1/auth/logout");
        }
        return uri.startsWith("/api/v1/users/me/password")
                || "DELETE".equals(request.getMethod()) && uri.startsWith("/api/v1/users/me");
    }
}
