package br.com.investia.identity.api;

import br.com.investia.identity.api.dto.AuthDtos.*;
import br.com.investia.identity.application.AuthService;
import br.com.investia.identity.domain.User;
import br.com.investia.identity.application.SessionService;
import br.com.investia.shared.web.CorrelationIdFilter;
import br.com.investia.shared.web.ClientIp;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "Auth", description = "Autenticação e ciclo de vida da sessão")
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final String COOKIE = "investia_session";

    private final AuthService authService;
    private final SessionService sessions;

    @Value("${app.session.cookie-secure:false}")
    private boolean cookieSecure;

    @Operation(summary = "Cadastro de usuário")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> register(@Valid @RequestBody RegisterRequest req,
                                        HttpServletRequest http) {
        User user = authService.register(req, clientIp(http));
        return Map.of("id", user.getId(), "email", user.getEmail());
    }

    @Operation(summary = "Login (retorna o access token; o refresh token vai em cookie HttpOnly)")
    @PostMapping("/login")
    public ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
        return withCookie(authService.login(req, ClientIp.address(http)), http);
    }

    @Operation(summary = "Renova a sessão a partir do cookie")
    @PostMapping("/refresh")
    public ResponseEntity<TokenResponse> refresh(@CookieValue(name = COOKIE, required = false) String token,
                                                 HttpServletRequest http) {
        return withCookie(sessions.renew(token, ClientIp.address(http)), http);
    }

    @Operation(summary = "Encerra a sessão atual")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = COOKIE, required = false) String token,
                                       HttpServletRequest http) {
        sessions.close(token);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie("", http).maxAge(0).build().toString())
                .build();
    }

    @Operation(summary = "Solicita redefinição de senha")
    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        authService.forgotPassword(req);
        return ResponseEntity.accepted().build();
    }

    @Operation(summary = "Redefine a senha com o token recebido")
    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        authService.resetPassword(req);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<TokenResponse> withCookie(SessionService.Session session, HttpServletRequest http) {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie(session.refreshToken(), http).build().toString())
                .body(session.body());
    }

    /**
     * Sem Max-Age, o cookie some quando o navegador fecha. HttpOnly o esconde do JavaScript e
     * SameSite=Strict impede que outro site o use.
     */
    private ResponseCookie.ResponseCookieBuilder cookie(String value, HttpServletRequest http) {
        return ResponseCookie.from(COOKIE, value)
                .httpOnly(true)
                .secure(cookieSecure || http.isSecure())
                .sameSite("Strict")
                .path("/api/v1/auth");
    }

    private String clientIp(HttpServletRequest http) {
        return ClientIp.of(http);
    }
}
