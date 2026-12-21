package br.com.investia.planning.application;

import br.com.investia.planning.api.dto.PlanningDtos.PlannedExpenseResponse;
import br.com.investia.planning.api.dto.PlanningDtos.PlanningSummary;
import br.com.investia.planning.api.dto.PlanningDtos.SavingsPlan;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Dicas de economia calculadas sobre o planejamento de um mês. */
@Service
@RequiredArgsConstructor
public class SavingsService {

    private static final int HISTORY_MONTHS = 3;

    private final PlanningService planning;

    @Transactional(readOnly = true)
    public SavingsPlan plan(UUID userId, int year, int month) {
        PlanningSummary summary = planning.summary(userId, year, month);
        return SavingsRules.analyze(
                planning.list(userId, year, month),
                summary.monthIncome(),
                summary.availableToContribute().subtract(summary.pending()),
                usualVariable(userId, YearMonth.of(year, month)),
                LocalDate.now());
    }

    /** Média dos gastos individuais nos meses anteriores que tiveram planejamento. */
    private BigDecimal usualVariable(UUID userId, YearMonth month) {
        List<BigDecimal> totals = new ArrayList<>();
        for (int i = 1; i <= HISTORY_MONTHS; i++) {
            YearMonth previous = month.minusMonths(i);
            BigDecimal total = planning.list(userId, previous.getYear(), previous.getMonthValue()).stream()
                    .filter(e -> "VARIABLE".equals(e.kind()) && e.goalId() == null)
                    .map(PlannedExpenseResponse::amount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            if (total.signum() > 0) {
                totals.add(total);
            }
        }
        if (totals.isEmpty()) {
            return null;
        }
        return totals.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(totals.size()), 2, RoundingMode.HALF_UP);
    }
}
