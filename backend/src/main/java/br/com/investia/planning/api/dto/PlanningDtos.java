package br.com.investia.planning.api.dto;

import br.com.investia.planning.domain.PlannedExpenseKind;
import br.com.investia.planning.domain.PlannedExpenseStatus;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PlanningDtos {

    private PlanningDtos() {
    }

    public record PlannedExpenseRequest(
            @NotBlank @Size(max = 255) String description,
            @NotNull @DecimalMin("0.00") BigDecimal amount,
            UUID categoryId,
            @NotNull LocalDate dueDate,
            @NotNull PlannedExpenseKind kind,
            PlannedExpenseStatus status,
            @Size(max = 255) String notes,
            UUID cardAccountId,
            /** Meses do gasto fixo ou parcelas da fatura (1 a 12). Ignorado no gasto individual. */
            @Min(1) @Max(12) Integer months,
            /**
             * Vencimento da fatura a pagar. Quando informado, vale como data do gasto;
             * sem ele, dueDate é a data da compra e a fatura é deduzida do cartão.
             */
            LocalDate invoiceDueDate) {
    }

    public record PlannedExpenseResponse(
            String id, String description, BigDecimal amount, String categoryId,
            LocalDate dueDate, String kind, String status, String notes,
            String cardAccountId, LocalDate invoiceClosingDate, LocalDate invoiceDueDate,
            String goalId, String seriesId, Integer installmentNumber, Integer installmentTotal) {
    }

    /**
     * Dica de economia. saving é nulo quando a dica não tem valor estimável;
     * recurring diz se a economia se repete todo mês; basis explica a conta.
     */
    public record SavingsTip(
            String id, String tone, String title, String detail, List<String> steps,
            BigDecimal saving, boolean recurring, String basis, List<String> expenseIds) {
    }

    /** Dicas do mês: economia que se repete, a que vale só uma vez e a soma em 12 meses. */
    public record SavingsPlan(List<SavingsTip> tips, BigDecimal monthSaving, BigDecimal onceSaving,
                              BigDecimal yearSaving) {
    }

    /**
     * Totais do mês. totalBalance é o saldo depois de todo o planejamento:
     * saldo anterior + entradas - gastos planejados (pagos ou não) - gastos avulsos
     * - contas em aberto de meses anteriores - o que falta reservar para as metas.
     */
    public record PlanningSummary(
            BigDecimal totalFixed, BigDecimal totalVariable, BigDecimal totalCreditCard,
            BigDecimal total, BigDecimal paid, BigDecimal pending,
            int count, int paidCount,
            BigDecimal monthIncome, BigDecimal carryOver, BigDecimal accumulatedIncome,
            BigDecimal afterDebts, BigDecimal reservedForGoals,
            BigDecimal availableToContribute,
            BigDecimal looseExpenses, BigDecimal overdue, BigDecimal totalBalance) {
    }

    /** Um mês da evolução; expense soma gastos planejados e avulsos. */
    public record MonthPoint(int year, int month, BigDecimal income, BigDecimal expense,
                             BigDecimal totalBalance) {
    }
}
