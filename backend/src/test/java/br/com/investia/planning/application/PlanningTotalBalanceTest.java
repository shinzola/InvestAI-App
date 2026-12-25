package br.com.investia.planning.application;

import br.com.investia.accounts.infrastructure.jpa.CreditCardJpaRepository;
import br.com.investia.goals.domain.Goal;
import br.com.investia.goals.infrastructure.jpa.GoalContributionJpaRepository;
import br.com.investia.goals.infrastructure.jpa.GoalJpaRepository;
import br.com.investia.planning.domain.PlannedExpense;
import br.com.investia.planning.domain.PlannedExpenseStatus;
import br.com.investia.planning.infrastructure.jpa.PlannedExpenseJpaRepository;
import br.com.investia.shared.domain.BusinessException;
import br.com.investia.shared.domain.Money;
import br.com.investia.transactions.application.TransactionQueryPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;

/** Saldo total: o que resta depois de todo o planejamento do mês. */
@ExtendWith(MockitoExtension.class)
class PlanningTotalBalanceTest {

    private static final LocalDate EPOCH = LocalDate.of(1970, 1, 1);

    @Mock private PlannedExpenseJpaRepository planned;
    @Mock private TransactionQueryPort transactions;
    @Mock private CreditCardJpaRepository creditCards;
    @Mock private GoalJpaRepository goals;
    @Mock private GoalContributionJpaRepository contributions;
    @InjectMocks private PlanningService service;

    private final UUID user = UUID.randomUUID();
    private final YearMonth now = YearMonth.now();
    private final PlannedExpense rent = expense("1200", PlannedExpenseStatus.PAID);
    private final PlannedExpense internet = expense("300", PlannedExpenseStatus.PLANNED);

    private PlannedExpense expense(String amount, PlannedExpenseStatus status) {
        return PlannedExpense.builder().id(UUID.randomUUID()).userId(user).description("Conta")
                .amount(Money.of(amount)).dueDate(now.atDay(10)).status(status).build();
    }

    @BeforeEach
    void setUp() {
        LocalDate start = now.atDay(1);
        BigDecimal zero = BigDecimal.ZERO;
        lenient().when(transactions.income(eq(user), any(), any())).thenReturn(zero);
        lenient().when(transactions.expense(eq(user), any(), any())).thenReturn(zero);
        lenient().when(planned.sumAmountBefore(eq(user), any())).thenReturn(zero);
        lenient().when(planned.sumPendingBefore(eq(user), any())).thenReturn(zero);
        // antes do mês: entraram 1000, 400 pagos, 50 avulsos e 100 em aberto
        lenient().when(transactions.income(user, EPOCH, start.minusDays(1))).thenReturn(new BigDecimal("1000"));
        lenient().when(transactions.expense(user, EPOCH, start.minusDays(1))).thenReturn(new BigDecimal("50"));
        lenient().when(planned.sumAmountBefore(user, start)).thenReturn(new BigDecimal("400"));
        lenient().when(planned.sumPendingBefore(user, start)).thenReturn(new BigDecimal("100"));
        // no mês: entram 3000, 80 avulsos
        lenient().when(transactions.income(user, start, now.atEndOfMonth())).thenReturn(new BigDecimal("3000"));
        lenient().when(transactions.expense(user, start, now.atEndOfMonth())).thenReturn(new BigDecimal("80"));
        lenient().when(planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(eq(user), any(), any()))
                .thenReturn(List.of(rent, internet));
        lenient().when(goals.findAllByUserIdOrderByCreatedAtDesc(user)).thenReturn(List.of(
                Goal.builder().id(UUID.randomUUID()).status(Goal.GoalStatus.ACTIVE)
                        .monthlyContribution(Money.of("200")).build()));
        lenient().when(contributions.contributedByGoalBetween(eq(user), any(), any())).thenReturn(List.of());
    }

    @Test
    void descontaTodoOPlanejamento() {
        var s = service.summary(user, now.getYear(), now.getMonthValue());
        // 550 + 3000 - 1500 - 80 - 100 - 200
        assertThat(s.carryOver()).isEqualByComparingTo("550");
        assertThat(s.totalBalance()).isEqualByComparingTo("1670");
    }

    @Test
    void pagarUmaContaNaoMudaOSaldoTotal() {
        internet.setStatus(PlannedExpenseStatus.PAID);
        assertThat(service.summary(user, now.getYear(), now.getMonthValue()).totalBalance())
                .isEqualByComparingTo("1670");
    }

    @Test
    void evolucaoTerminaNoMesmoSaldoDoResumo() {
        var points = service.monthly(user, now.getYear(), now.getMonthValue(), 1);
        assertThat(points).hasSize(1);
        assertThat(points.get(0).expense()).isEqualByComparingTo("1580");
        assertThat(points.get(0).totalBalance()).isEqualByComparingTo("1670");
    }

    @Test
    void recusaPeriodosInvalidos() {
        assertThatThrownBy(() -> service.monthly(user, 2026, 12, 13)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.period(user, LocalDate.of(2026, 2, 1), LocalDate.of(2026, 1, 1)))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.period(user, LocalDate.of(2024, 1, 1), LocalDate.of(2026, 1, 1)))
                .isInstanceOf(BusinessException.class);
    }
}
