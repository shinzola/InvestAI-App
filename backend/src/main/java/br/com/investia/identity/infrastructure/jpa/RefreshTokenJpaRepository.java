package br.com.investia.identity.infrastructure.jpa;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenJpaRepository extends JpaRepository<RefreshTokenRecord, UUID> {
    Optional<RefreshTokenRecord> findByTokenHash(String tokenHash);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE RefreshTokenRecord r SET r.revokedAt = :now, r.rotatedAt = NULL "
            + "WHERE r.userId = :userId AND (r.revokedAt IS NULL OR r.rotatedAt IS NOT NULL)")
    int revokeAllByUserId(@Param("userId") UUID userId, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE RefreshTokenRecord r SET r.revokedAt = :now, r.rotatedAt = NULL "
            + "WHERE r.sessionId = :sessionId AND (r.revokedAt IS NULL OR r.rotatedAt IS NOT NULL)")
    int revokeSession(@Param("sessionId") UUID sessionId, @Param("now") Instant now);

    long deleteByExpiresAtBefore(Instant cutoff);
}
