package br.com.investia.planning.infrastructure.jpa;

import br.com.investia.planning.domain.PlannedExpense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface PlannedExpenseJpaRepository extends JpaRepository<PlannedExpense, UUID> {

    List<PlannedExpense> findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(
            UUID userId, LocalDate start, LocalDate end);

    /** Soma dos gastos já pagos antes de uma data — base do saldo que transita entre meses. */
    @Query(value = """
            SELECT COALESCE(SUM(e.amount), 0)
            FROM planned_expenses e
            WHERE e.user_id = :userId AND e.due_date < :before AND e.status = 'PAID'
            """, nativeQuery = true)
    BigDecimal sumAmountBefore(@Param("userId") UUID userId, @Param("before") LocalDate before);

    /** Gastos de antes de uma data que continuam sem pagamento. */
    @Query(value = """
            SELECT COALESCE(SUM(e.amount), 0)
            FROM planned_expenses e
            WHERE e.user_id = :userId AND e.due_date < :before AND e.status <> 'PAID'
            """, nativeQuery = true)
    BigDecimal sumPendingBefore(@Param("userId") UUID userId, @Param("before") LocalDate before);

    /** Remove os gastos de planejamento gerados pelos aportes de uma meta. */
    void deleteAllByUserIdAndGoalId(UUID userId, UUID goalId);
}
