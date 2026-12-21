package br.com.investia.ai.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** Cota mensal de tokens de um usuário na chave de IA da plataforma. */
@Entity
@Table(name = "ai_quota")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiQuota {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "monthly_tokens", nullable = false)
    private long monthlyTokens;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
