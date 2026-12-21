package br.com.investia.ai.application;

import br.com.investia.ai.domain.AiQuota;
import br.com.investia.ai.domain.AiUsage;
import br.com.investia.ai.infrastructure.jpa.AiQuotaJpaRepository;
import br.com.investia.ai.infrastructure.jpa.AiUsageJpaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.UUID;

/**
 * Mede e limita o consumo de tokens na chave de IA da plataforma.
 *
 * O cliente não traz a própria chave: quem paga o provedor é o operador do
 * sistema. Por isso cada chamada é registrada e comparada com a cota mensal
 * do usuário.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiUsageService {

    private final AiUsageJpaRepository usage;
    private final AiQuotaJpaRepository quotas;
    private final br.com.investia.billing.application.PlanService plans;

    @Value("${app.ai.monthly-token-quota:300000}")
    private long defaultMonthlyQuota;

    public record UsageView(long usedTokens, long quotaTokens, long remainingTokens,
                            double usedPct, String period) {
    }

    /** Início do mês corrente em UTC. */
    static Instant monthStart() {
        YearMonth ym = YearMonth.now(ZoneOffset.UTC);
        return ym.atDay(1).atStartOfDay().toInstant(ZoneOffset.UTC);
    }

    @Transactional(readOnly = true)
    public long usedThisMonth(UUID userId) {
        return usage.tokensSince(userId, monthStart());
    }

    /**
     * Cota efetiva: o plano define o teto. Gratuito não tem IA na nuvem (0).
     * Um override gravado em {@code ai_quota} nunca passa do teto do plano.
     */
    @Transactional(readOnly = true)
    public long quotaOf(UUID userId) {
        br.com.investia.billing.domain.Plan plan = plans.planOf(userId);
        if (!plan.hasCloudAi()) {
            return 0;
        }
        long ceiling = Math.min(plan.monthlyAiTokens(), defaultMonthlyQuota);
        return quotas.findById(userId)
                .map(AiQuota::getMonthlyTokens)
                .filter(v -> v > 0)
                .map(v -> Math.min(v, ceiling))
                .orElse(ceiling);
    }

    @Transactional(readOnly = true)
    public UsageView view(UUID userId) {
        long used = usedThisMonth(userId);
        long quota = quotaOf(userId);
        long remaining = Math.max(0, quota - used);
        double pct = quota <= 0 ? 0.0 : Math.min(100.0, used * 100.0 / quota);
        return new UsageView(used, quota, remaining, Math.round(pct * 10) / 10.0,
                YearMonth.now(ZoneOffset.UTC).toString());
    }

    /** true quando o plano inclui IA na nuvem e ainda há cota para mais uma chamada. */
    @Transactional(readOnly = true)
    public boolean hasQuota(UUID userId) {
        long quota = quotaOf(userId);
        return quota > 0 && usedThisMonth(userId) < quota;
    }

    @Transactional
    public void record(UUID userId, String model, LlmClient.Usage tokens) {
        if (tokens == null || tokens.total() <= 0) {
            return;
        }
        usage.save(AiUsage.builder()
                .id(UUID.randomUUID())
                .userId(userId)
                .model(model == null || model.isBlank() ? "desconhecido" : model)
                .promptTokens(tokens.promptTokens())
                .completionTokens(tokens.completionTokens())
                .createdAt(Instant.now())
                .build());
    }

    @Transactional
    public UsageView setQuota(UUID userId, long monthlyTokens) {
        quotas.save(AiQuota.builder().userId(userId).monthlyTokens(Math.max(0, monthlyTokens)).build());
        return view(userId);
    }
}
