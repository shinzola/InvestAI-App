package br.com.investia.ai.infrastructure.jpa;

import br.com.investia.ai.domain.AiUsage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;

public interface AiUsageJpaRepository extends JpaRepository<AiUsage, UUID> {

    @Query("""
            select coalesce(sum(u.promptTokens) + sum(u.completionTokens), 0)
            from AiUsage u
            where u.userId = :userId and u.createdAt >= :since
            """)
    long tokensSince(@Param("userId") UUID userId, @Param("since") Instant since);
}
