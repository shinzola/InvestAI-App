package br.com.investia.billing.application;

import br.com.investia.accounts.infrastructure.jpa.AccountJpaRepository;
import br.com.investia.billing.domain.Plan;
import br.com.investia.billing.domain.PlanFeature;
import br.com.investia.goals.infrastructure.jpa.GoalJpaRepository;
import br.com.investia.identity.domain.User;
import br.com.investia.identity.infrastructure.jpa.UserJpaRepository;
import br.com.investia.shared.domain.ApiException;
import br.com.investia.shared.domain.NotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Resolve o plano efetivo do usuário e aplica os limites comerciais.
 *
 * Plano pago com data de expiração vencida cai para FREE na leitura — o
 * usuário não perde dados, só deixa de acessar os recursos pagos.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PlanService {

    private final UserJpaRepository users;
    private final AccountJpaRepository accounts;
    private final GoalJpaRepository goals;

    /** Libera o Pro sem pagamento. Para uso próprio e testes: não há cobrança integrada. */
    @Value("${app.billing.manual-activation:false}")
    private boolean manualActivation;

    /** Limites e consumo do plano, no formato que a interface consome. */
    public record PlanView(
            String plan,
            String label,
            boolean paid,
            Instant expiresAt,
            int maxAccounts,
            int maxGoals,
            long monthlyAiTokens,
            boolean pdfReports,
            boolean invoiceImport,
            boolean cloudAi,
            long accountsUsed,
            long goalsUsed,
            boolean manualActivation,
            List<FeatureView> features) {
    }

    public record FeatureView(String id, String label, boolean included) {
    }

    @Transactional(readOnly = true)
    public Plan planOf(UUID userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado"));
        Plan plan = user.getPlan() == null ? Plan.FREE : user.getPlan();
        if (plan.isPaid() && user.getPlanExpiresAt() != null
                && user.getPlanExpiresAt().isBefore(Instant.now())) {
            return Plan.FREE;
        }
        return plan;
    }

    @Transactional(readOnly = true)
    public PlanView view(UUID userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado"));
        Plan plan = planOf(userId);
        long accountCount = accounts.findAllByUserIdOrderByCreatedAtAsc(userId).size();
        long goalCount = goals.findAllByUserIdOrderByCreatedAtDesc(userId).size();
        List<FeatureView> features = java.util.Arrays.stream(PlanFeature.values())
                .map(f -> new FeatureView(f.name(), f.label(), f.allowedIn(plan)))
                .toList();
        return new PlanView(plan.name(), plan.label(), plan.isPaid(),
                plan.isPaid() ? user.getPlanExpiresAt() : null,
                plan.maxAccounts(), plan.maxGoals(), plan.monthlyAiTokens(),
                plan.pdfReports(), plan.invoiceImport(), plan.hasCloudAi(),
                accountCount, goalCount, manualActivation, features);
    }

    /** Bloqueia o recurso quando o plano não o inclui. */
    @Transactional(readOnly = true)
    public void require(UUID userId, PlanFeature feature) {
        Plan plan = planOf(userId);
        if (!feature.allowedIn(plan)) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED,
                    feature.label() + " faz parte do plano Pro. Faça upgrade em Ajustes.");
        }
    }

    /** Verifica o teto de contas antes de criar mais uma. */
    @Transactional(readOnly = true)
    public void requireAccountSlot(UUID userId) {
        Plan plan = planOf(userId);
        if (plan.maxAccounts() == 0) {
            return;
        }
        long current = accounts.findAllByUserIdOrderByCreatedAtAsc(userId).size();
        if (current >= plan.maxAccounts()) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED,
                    "O plano " + plan.label() + " permite " + plan.maxAccounts()
                            + " contas. Faça upgrade para adicionar mais.");
        }
    }

    /** Verifica o teto de metas antes de criar mais uma. */
    @Transactional(readOnly = true)
    public void requireGoalSlot(UUID userId) {
        Plan plan = planOf(userId);
        if (plan.maxGoals() == 0) {
            return;
        }
        long current = goals.findAllByUserIdOrderByCreatedAtDesc(userId).size();
        if (current >= plan.maxGoals()) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED,
                    "O plano " + plan.label() + " permite " + plan.maxGoals()
                            + " metas. Faça upgrade para criar mais.");
        }
    }

    /**
     * Troca o plano do próprio usuário.
     *
     * Voltar ao gratuito é sempre possível. Ativar o Pro depende do gateway de pagamento,
     * ainda não integrado, ou de o operador liberar a ativação manual.
     */
    @Transactional
    public PlanView change(UUID userId, String rawPlan, Integer months) {
        Plan plan = Plan.from(rawPlan);
        if (plan.isPaid() && !manualActivation) {
            throw new ApiException(HttpStatus.FORBIDDEN, "A assinatura do Pro ainda não está disponível");
        }
        User user = users.findById(userId)
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado"));
        user.setPlan(plan);
        if (plan.isPaid()) {
            int window = months == null || months <= 0 ? 1 : months;
            Instant base = user.getPlanExpiresAt() != null && user.getPlanExpiresAt().isAfter(Instant.now())
                    ? user.getPlanExpiresAt()
                    : Instant.now();
            user.setPlanExpiresAt(base.plusSeconds(window * 30L * 24 * 3600));
        } else {
            user.setPlanExpiresAt(null);
        }
        users.save(user);
        log.info("Plano do usuário {} alterado para {}", userId, plan);
        return view(userId);
    }
}
