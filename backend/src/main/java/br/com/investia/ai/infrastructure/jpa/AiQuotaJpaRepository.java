package br.com.investia.ai.infrastructure.jpa;

import br.com.investia.ai.domain.AiQuota;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AiQuotaJpaRepository extends JpaRepository<AiQuota, UUID> {
}
