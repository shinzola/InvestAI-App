package br.com.investia.ai.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Uma chamada ao provedor de LLM, com o consumo informado no campo `usage`.
 * Serve para medir o gasto de cada usuário na chave da plataforma.
 */
@Entity
@Table(name = "ai_usage")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiUsage {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, length = 120)
    private String model;

    @Column(name = "prompt_tokens", nullable = false)
    private int promptTokens;

    @Column(name = "completion_tokens", nullable = false)
    private int completionTokens;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public int totalTokens() {
        return promptTokens + completionTokens;
    }
}
