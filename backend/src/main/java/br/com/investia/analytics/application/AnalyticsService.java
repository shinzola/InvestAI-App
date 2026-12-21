package br.com.investia.analytics.application;

import br.com.investia.accounts.application.AccountService;
import br.com.investia.goals.api.dto.GoalDtos.GoalResponse;
import br.com.investia.goals.application.GoalService;
import br.com.investia.planning.domain.PlannedExpense;
import br.com.investia.planning.domain.PlannedExpenseKind;
import br.com.investia.planning.domain.PlannedExpenseStatus;
import br.com.investia.planning.infrastructure.jpa.PlannedExpenseJpaRepository;
import br.com.investia.portfolio.application.PortfolioService;
import br.com.investia.portfolio.application.RebalancingService;
import br.com.investia.shared.domain.PeriodRange;
import br.com.investia.transactions.application.TransactionQueryPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Sumário do dashboard, evolução patrimonial, alocação e rebalanceamento. */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private final TransactionQueryPort transactions;
    private final AccountService accounts;
    private final PortfolioService portfolio;
    private final GoalService goals;
    private final PlannedExpenseJpaRepository planned;
    private final RiskService riskService;
    private final RebalancingService rebalancing;

    @Transactional(readOnly = true)
    public Summary summary(UUID userId, int year, int month) {
        var period = PeriodRange.ofMonth(year, month);
        var prev = period.start().minusMonths(1);
        var prevPeriod = PeriodRange.ofMonth(prev.getYear(), prev.getMonthValue());

        BigDecimal income = transactions.income(userId, period.start(), period.end());
        BigDecimal expense = transactions.expense(userId, period.start(), period.end());
        BigDecimal prevIncome = transactions.income(userId, prevPeriod.start(), prevPeriod.end());
        BigDecimal prevExpense = transactions.expense(userId, prevPeriod.start(), prevPeriod.end());

        BigDecimal cash = accounts.list(userId).stream()
                .map(a -> a.balance())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<br.com.investia.portfolio.api.dto.PortfolioDtos.PositionResponse> positions =
                portfolio.listPositions(userId);
        BigDecimal portfolioValue = positions.stream()
                .map(p -> p.marketValue())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal netWorth = cash.add(portfolioValue);

        return new Summary(
                income, expense, income.subtract(expense),
                pctChange(prevExpense, expense), pctChange(prevIncome, income),
                cash, portfolioValue, netWorth);
    }

    /**
     * Desmembra o mês em três frentes: metas (aportes), carteira (posições)
     * e planejamento (gastos fixos, individuais e de cartão).
     */
    @Transactional(readOnly = true)
    public Breakdown breakdown(UUID userId, int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        List<PlannedExpense> items = planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(
                userId, ym.atDay(1), ym.atEndOfMonth());

        Map<UUID, BigDecimal> contributedByGoal = new LinkedHashMap<>();
        for (PlannedExpense p : items) {
            if (p.getGoalId() != null) {
                contributedByGoal.merge(p.getGoalId(), p.getAmount().value(), BigDecimal::add);
            }
        }

        List<GoalSlice> goalSlices = new ArrayList<>();
        BigDecimal goalsSaved = BigDecimal.ZERO;
        BigDecimal goalsContributed = BigDecimal.ZERO;
        for (GoalResponse g : goals.list(userId)) {
            UUID goalId = UUID.fromString(g.id());
            BigDecimal contributed = contributedByGoal.getOrDefault(goalId, BigDecimal.ZERO);
            goalsSaved = goalsSaved.add(g.saved());
            goalsContributed = goalsContributed.add(contributed);
            goalSlices.add(new GoalSlice(g.id(), g.name(), g.saved(), g.targetAmount(),
                    g.progressPct(), contributed));
        }

        List<br.com.investia.portfolio.api.dto.PortfolioDtos.PositionResponse> positions =
                portfolio.listPositions(userId);
        BigDecimal portfolioValue = positions.stream()
                .map(p -> p.marketValue())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        Map<String, BigDecimal> byType = new LinkedHashMap<>();
        for (var p : positions) {
            String label = p.type() == null ? "Outros" : p.type();
            byType.merge(label, p.marketValue(), BigDecimal::add);
        }
        List<PortfolioSlice> portfolioSlices = byType.entrySet().stream()
                .map(e -> new PortfolioSlice(e.getKey(), e.getValue(), share(e.getValue(), portfolioValue)))
                .sorted((a, b) -> b.value().compareTo(a.value()))
                .toList();

        BigDecimal fixed = sum(items, PlannedExpenseKind.FIXED);
        BigDecimal variable = sum(items, PlannedExpenseKind.VARIABLE);
        BigDecimal creditCard = sum(items, PlannedExpenseKind.CREDIT_CARD);
        BigDecimal total = fixed.add(variable).add(creditCard);
        BigDecimal paid = items.stream()
                .filter(i -> i.getStatus() == PlannedExpenseStatus.PAID)
                .map(i -> i.getAmount().value())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        int paidCount = (int) items.stream()
                .filter(i -> i.getStatus() == PlannedExpenseStatus.PAID).count();

        PlanningSlice planning = new PlanningSlice(fixed, variable, creditCard, total, paid,
                total.subtract(paid), items.size(), paidCount);

        return new Breakdown(goalSlices, goalsSaved, goalsContributed,
                portfolioSlices, portfolioValue, planning);
    }

    private BigDecimal sum(List<PlannedExpense> items, PlannedExpenseKind kind) {
        return items.stream()
                .filter(i -> i.getKind() == kind)
                .map(i -> i.getAmount().value())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private double share(BigDecimal part, BigDecimal total) {
        if (total == null || total.signum() == 0) {
            return 0;
        }
        return part.multiply(BigDecimal.valueOf(100))
                .divide(total, 2, RoundingMode.HALF_UP).doubleValue();
    }

    @Transactional(readOnly = true)
    public RiskService.RiskMetrics risk(UUID userId, int months) {
        var period = PeriodRange.lastMonths(months, LocalDate.now());
        return riskService.metrics(userId, period.start(), period.end());
    }

    @Transactional(readOnly = true)
    public RebalancingService.AllocationReport allocation(UUID userId) {
        return rebalancing.allocation(userId);
    }

    @Transactional(readOnly = true)
    public RebalancingService.AllocationReport rebalancing(UUID userId) {
        return rebalancing.allocation(userId);
    }

    private BigDecimal pctChange(BigDecimal base, BigDecimal current) {
        if (base.signum() == 0) {
            return BigDecimal.ZERO;
        }
        return current.subtract(base).multiply(BigDecimal.valueOf(100))
                .divide(base, 2, RoundingMode.HALF_UP);
    }

    public record Summary(
            BigDecimal income, BigDecimal expense, BigDecimal balance,
            BigDecimal expenseChangePct, BigDecimal incomeChangePct,
            BigDecimal cashBalance, BigDecimal portfolioValue, BigDecimal netWorth) {
    }

    public record GoalSlice(String id, String name, BigDecimal saved, BigDecimal targetAmount,
                            double progressPct, BigDecimal contributedThisMonth) {
    }

    public record PortfolioSlice(String label, BigDecimal value, double pct) {
    }

    public record PlanningSlice(BigDecimal fixed, BigDecimal variable, BigDecimal creditCard,
                                BigDecimal total, BigDecimal paid, BigDecimal pending,
                                int count, int paidCount) {
    }

    public record Breakdown(List<GoalSlice> goals, BigDecimal goalsSaved, BigDecimal goalsContributedThisMonth,
                            List<PortfolioSlice> portfolio, BigDecimal portfolioValue,
                            PlanningSlice planning) {
    }
}
