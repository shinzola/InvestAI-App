package br.com.investia.identity.domain;

import br.com.investia.billing.domain.Plan;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Usuário (aggregate root de identidade).
 * Nota: anotações JPA/Lombok são metadados de mapeamento; a lógica de
 * negócio desta classe não depende de framework.
 */
@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    /** Versão dos termos e da política publicados no site; mude junto com o texto. */
    public static final String CURRENT_TERMS = "2026-12-24";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserStatus status;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "locked_until")
    private Instant lockedUntil;

    @Column(name = "accepted_terms_at")
    private Instant acceptedTermsAt;

    @Column(name = "terms_version", length = 20)
    private String termsVersion;

    @Column(length = 32)
    private String phone;

    @Column(name = "birth_date")
    private java.time.LocalDate birthDate;

    @Column(length = 2)
    private String country;

    @Column(name = "marketing_opt_in", nullable = false)
    private boolean marketingOptIn;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Plan plan = Plan.FREE;

    @Column(name = "plan_expires_at")
    private Instant planExpiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
        if (status == null) {
            status = UserStatus.ACTIVE;
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public boolean isLocked(Instant now) {
        return lockedUntil != null && lockedUntil.isAfter(now);
    }

    /** Registra tentativa falha; bloqueia após max tentativas por lockDuration. */
    public void registerFailure(int max, java.time.Duration lockDuration, Instant now) {
        if (lockedUntil != null && !lockedUntil.isAfter(now)) {
            // o bloqueio anterior já foi cumprido: a contagem recomeça
            failedAttempts = 0;
            lockedUntil = null;
        }
        failedAttempts++;
        if (failedAttempts >= max) {
            status = UserStatus.LOCKED;
            lockedUntil = now.plus(lockDuration);
        }
    }

    public void registerSuccess() {
        failedAttempts = 0;
        lockedUntil = null;
        if (status == UserStatus.LOCKED) {
            status = UserStatus.ACTIVE;
        }
    }
}
