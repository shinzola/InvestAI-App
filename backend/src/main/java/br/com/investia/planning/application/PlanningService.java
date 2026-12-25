package br.com.investia.planning.application;

import br.com.investia.accounts.domain.CreditCard;
import br.com.investia.accounts.infrastructure.jpa.CreditCardJpaRepository;
import br.com.investia.goals.domain.Goal;
import br.com.investia.goals.infrastructure.jpa.GoalContributionJpaRepository;
import br.com.investia.goals.infrastructure.jpa.GoalJpaRepository;
import br.com.investia.planning.api.dto.PlanningDtos.*;
import br.com.investia.planning.domain.PlannedExpense;
import br.com.investia.planning.domain.PlannedExpenseKind;
import br.com.investia.planning.domain.PlannedExpenseStatus;
import br.com.investia.planning.infrastructure.jpa.PlannedExpenseJpaRepository;
import br.com.investia.shared.domain.ApiException;
import br.com.investia.shared.domain.BusinessException;
import br.com.investia.shared.domain.Money;
import br.com.investia.transactions.application.CategoryService;
import br.com.investia.transactions.application.TransactionQueryPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/** Planejamento mensal de gastos: fixos e individuais, agrupados por data. */
@Service
@RequiredArgsConstructor
public class PlanningService {

    /** Início da série histórica: tudo que entrou ou foi planejado a partir daqui conta no saldo. */
    private static final LocalDate EPOCH = LocalDate.of(1970, 1, 1);

    private final PlannedExpenseJpaRepository planned;
    private final TransactionQueryPort transactions;
    private final CreditCardJpaRepository creditCards;
    private final GoalJpaRepository goals;
    private final GoalContributionJpaRepository contributions;
    private final CategoryService categories;

    @Transactional(readOnly = true)
    public List<PlannedExpenseResponse> list(UUID userId, int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        return planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(
                        userId, ym.atDay(1), ym.atEndOfMonth())
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<PlannedExpenseResponse> period(UUID userId, LocalDate start, LocalDate end) {
        if (end.isBefore(start)) {
            throw new BusinessException("A data final deve ser igual ou posterior à inicial");
        }
        if (end.isAfter(start.plusYears(1))) {
            throw new BusinessException("Consulte no máximo 12 meses por vez");
        }
        return planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(userId, start, end)
                .stream().map(this::toResponse).toList();
    }

    @Transactional
    public List<PlannedExpenseResponse> create(UUID userId, PlannedExpenseRequest req) {
        requireCardWhenCredit(userId, req);
        // Gasto fixo e parcela de fatura podem valer por vários meses.
        // Cada mês vira uma linha própria, ligada pela mesma série.
        int months = req.kind() != PlannedExpenseKind.VARIABLE && req.months() != null
                ? req.months() : 1;
        LocalDate firstDue = dueDateOf(req);
        UUID seriesId = months > 1 ? UUID.randomUUID() : null;
        List<PlannedExpenseResponse> created = new ArrayList<>(months);
        for (int i = 0; i < months; i++) {
            PlannedExpense e = PlannedExpense.builder()
                    .userId(userId)
                    .description(req.description().trim())
                    .amount(Money.of(req.amount()))
                    .categoryId(req.categoryId())
                    .dueDate(shiftMonth(firstDue, i))
                    .kind(req.kind())
                    .status(req.status() == null ? PlannedExpenseStatus.PLANNED : req.status())
                    .notes(req.notes())
                    .cardAccountId(cardOf(req))
                    .seriesId(seriesId)
                    .installmentNumber(months > 1 ? i + 1 : null)
                    .installmentTotal(months > 1 ? months : null)
                    .build();
            applyInvoiceDates(e, isInvoicePayment(req));
            PlannedExpense saved = planned.save(e);
            if (saved.getStatus() != PlannedExpenseStatus.PAID) {
                // Gasto no cartão consome o limite na hora; ao pagar a fatura ele volta.
                adjustLimit(saved, saved.getAmount().value().negate());
            }
            created.add(toResponse(saved));
        }
        return created;
    }

    /** Mesmo dia do mês, avançando N meses e respeitando meses mais curtos. */
    private LocalDate shiftMonth(LocalDate date, int months) {
        if (months == 0) {
            return date;
        }
        YearMonth target = YearMonth.from(date).plusMonths(months);
        return target.atDay(Math.min(date.getDayOfMonth(), target.lengthOfMonth()));
    }

    @Transactional
    public PlannedExpenseResponse update(UUID userId, UUID id, PlannedExpenseRequest req) {
        requireCardWhenCredit(userId, req);
        PlannedExpense e = find(userId, id);
        BigDecimal previousAmount = e.getAmount().value();
        boolean cardChanged = e.getKind() != req.kind()
                || !Objects.equals(e.getCardAccountId(), cardOf(req));
        if (cardChanged && e.getStatus() != PlannedExpenseStatus.PAID) {
            // O gasto sai do cartão antigo: devolve o limite que consumia lá.
            adjustLimit(e, previousAmount);
        }
        e.setDescription(req.description().trim());
        e.setAmount(Money.of(req.amount()));
        e.setCategoryId(req.categoryId());
        e.setDueDate(dueDateOf(req));
        e.setKind(req.kind());
        e.setStatus(req.status() == null ? e.getStatus() : req.status());
        e.setNotes(req.notes());
        e.setCardAccountId(cardOf(req));
        applyInvoiceDates(e, isInvoicePayment(req));
        PlannedExpense saved = planned.save(e);
        if (cardChanged) {
            if (saved.getStatus() != PlannedExpenseStatus.PAID) {
                adjustLimit(saved, saved.getAmount().value().negate());
            }
            return toResponse(saved);
        }
        BigDecimal delta = saved.getAmount().value().subtract(previousAmount);
        if (delta.signum() != 0) {
            // Pago: o limite já foi liberado pelo valor antigo, então libera a diferença.
            // Previsto: o limite está consumido, então consome a diferença.
            adjustLimit(saved,
                    saved.getStatus() == PlannedExpenseStatus.PAID ? delta : delta.negate());
        }
        return toResponse(saved);
    }

    /**
     * Alterna entre previsto e pago. No cartão de crédito, quitar a fatura
     * devolve o valor ao limite disponível; desmarcar volta a consumir.
     */
    @Transactional
    public PlannedExpenseResponse togglePaid(UUID userId, UUID id) {
        PlannedExpense e = find(userId, id);
        boolean paying = e.getStatus() != PlannedExpenseStatus.PAID;
        e.setStatus(paying ? PlannedExpenseStatus.PAID : PlannedExpenseStatus.PLANNED);
        PlannedExpense saved = planned.save(e);
        adjustLimit(saved, paying ? saved.getAmount().value() : saved.getAmount().value().negate());
        return toResponse(saved);
    }

    @Transactional
    public void delete(UUID userId, UUID id) {
        PlannedExpense e = find(userId, id);
        // Previsto consumia limite: apagar devolve. Pago já estava liberado.
        if (e.getStatus() != PlannedExpenseStatus.PAID) {
            adjustLimit(e, e.getAmount().value());
        }
        planned.delete(e);
    }

    @Transactional(readOnly = true)
    public PlanningSummary summary(UUID userId, int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        LocalDate monthStart = ym.atDay(1);
        LocalDate monthEnd = ym.atEndOfMonth();
        List<PlannedExpense> items = planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(
                userId, monthStart, monthEnd);

        BigDecimal fixed = sum(items, PlannedExpenseKind.FIXED);
        BigDecimal variable = sum(items, PlannedExpenseKind.VARIABLE);
        BigDecimal creditCard = sum(items, PlannedExpenseKind.CREDIT_CARD);
        BigDecimal total = fixed.add(variable).add(creditCard);
        BigDecimal paid = items.stream()
                .filter(i -> i.getStatus() == PlannedExpenseStatus.PAID)
                .map(i -> i.getAmount().value())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pending = total.subtract(paid);
        int paidCount = (int) items.stream()
                .filter(i -> i.getStatus() == PlannedExpenseStatus.PAID).count();

        BigDecimal monthIncome = transactions.income(userId, monthStart, monthEnd);
        BigDecimal loose = transactions.expense(userId, monthStart, monthEnd);
        // O saldo não zera na virada do mês: o que sobrou dos meses anteriores transita.
        BigDecimal carryOver = carryOver(userId, monthStart);
        BigDecimal accumulatedIncome = carryOver.add(monthIncome);
        // Saldo descontando apenas o que foi confirmado como pago, já com o saldo trazido.
        BigDecimal afterDebts = accumulatedIncome.subtract(paid).subtract(loose);
        // As metas saem dessa sobra, não da renda bruta.
        BigDecimal reserved = reservedForGoals(userId, ym);
        BigDecimal available = afterDebts.subtract(reserved);
        // Conta vencida em outro mês e não paga ainda vai sair do bolso.
        BigDecimal overdue = planned.sumPendingBefore(userId, monthStart);
        BigDecimal totalBalance = available.subtract(pending).subtract(overdue);

        return new PlanningSummary(fixed, variable, creditCard, total, paid, pending,
                items.size(), paidCount, monthIncome, carryOver, accumulatedIncome,
                afterDebts, reserved, available, loose, overdue, totalBalance);
    }

    /** Série mensal terminando no mês informado; o último ponto é igual ao saldo total do resumo. */
    @Transactional(readOnly = true)
    public List<MonthPoint> monthly(UUID userId, int year, int month, int months) {
        if (months < 1 || months > 12) {
            throw new BusinessException("Escolha de 1 a 12 meses");
        }
        YearMonth last = YearMonth.of(year, month);
        YearMonth first = last.minusMonths(months - 1L);
        Map<YearMonth, BigDecimal> plannedByMonth = new HashMap<>();
        for (PlannedExpense e : planned.findAllByUserIdAndDueDateBetweenOrderByDueDateAsc(
                userId, first.atDay(1), last.atEndOfMonth())) {
            plannedByMonth.merge(YearMonth.from(e.getDueDate()), e.getAmount().value(), BigDecimal::add);
        }
        BigDecimal balance = carryOver(userId, first.atDay(1))
                .subtract(planned.sumPendingBefore(userId, first.atDay(1)));
        List<MonthPoint> points = new ArrayList<>(months);
        for (YearMonth ym = first; !ym.isAfter(last); ym = ym.plusMonths(1)) {
            BigDecimal income = transactions.income(userId, ym.atDay(1), ym.atEndOfMonth());
            BigDecimal expense = plannedByMonth.getOrDefault(ym, BigDecimal.ZERO)
                    .add(transactions.expense(userId, ym.atDay(1), ym.atEndOfMonth()));
            balance = balance.add(income).subtract(expense);
            points.add(new MonthPoint(ym.getYear(), ym.getMonthValue(), income, expense,
                    balance.subtract(reservedForGoals(userId, ym))));
        }
        return points;
    }

    /**
     * Saldo trazido dos meses anteriores: tudo que entrou antes do mês menos
     * tudo que foi pago ou gasto antes dele. Assim o valor registrado uma vez
     * continua valendo nos meses seguintes, sem precisar relançar.
     */
    private BigDecimal carryOver(UUID userId, LocalDate monthStart) {
        if (monthStart.getYear() <= EPOCH.getYear()) {
            return BigDecimal.ZERO;
        }
        BigDecimal previousIncome = transactions.income(userId, EPOCH, monthStart.minusDays(1));
        BigDecimal previousPlanned = planned.sumAmountBefore(userId, monthStart);
        BigDecimal previousLoose = transactions.expense(userId, EPOCH, monthStart.minusDays(1));
        return previousIncome.subtract(previousPlanned).subtract(previousLoose);
    }

    /**
     * Quanto do mês já está comprometido com o aporte mensal das metas ativas.
     * Desconta o que o usuário já aportou no mês, porque esse aporte entra no
     * planejamento como gasto quitado e não pode ser contado duas vezes.
     */
    private BigDecimal reservedForGoals(UUID userId, YearMonth ym) {
        if (ym.isBefore(YearMonth.now())) {
            return BigDecimal.ZERO; // mês encerrado: vale só o que foi aportado de fato
        }
        List<Goal> active = goals.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(g -> g.getStatus() == Goal.GoalStatus.ACTIVE)
                .toList();
        if (active.isEmpty()) {
            return BigDecimal.ZERO;
        }
        Map<UUID, BigDecimal> contributed = new HashMap<>();
        for (Object[] row : contributions.contributedByGoalBetween(
                userId, ym.atDay(1), ym.atEndOfMonth())) {
            contributed.put((UUID) row[0], new BigDecimal(row[1].toString()));
        }
        return active.stream()
                .map(g -> {
                    BigDecimal monthly = g.getMonthlyContribution() == null
                            ? BigDecimal.ZERO : g.getMonthlyContribution().value();
                    BigDecimal done = contributed.getOrDefault(g.getId(), BigDecimal.ZERO);
                    BigDecimal remaining = monthly.subtract(done);
                    return remaining.signum() > 0 ? remaining : BigDecimal.ZERO;
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal sum(List<PlannedExpense> items, PlannedExpenseKind kind) {
        return items.stream()
                .filter(i -> i.getKind() == kind)
                .map(i -> i.getAmount().value())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /**
     * Gasto no cartão precisa dizer qual cartão: é dele que sai o limite
     * consumido e o limite devolvido quando a fatura é paga.
     */
    private void requireCardWhenCredit(UUID userId, PlannedExpenseRequest req) {
        if (req.categoryId() != null) {
            categories.find(userId, req.categoryId()); // garante posse da categoria
        }
        if (req.kind() != PlannedExpenseKind.CREDIT_CARD) {
            return;
        }
        if (req.cardAccountId() == null) {
            throw new BusinessException("Selecione a conta do cartão de crédito");
        }
        if (creditCards.findByUserIdAndAccountId(userId, req.cardAccountId()).isEmpty()) {
            throw new BusinessException("Esta conta não tem cartão de crédito cadastrado");
        }
    }

    /** Só o gasto no cartão guarda a conta, que já foi conferida acima. */
    private static UUID cardOf(PlannedExpenseRequest req) {
        return req.kind() == PlannedExpenseKind.CREDIT_CARD ? req.cardAccountId() : null;
    }

    private boolean isInvoicePayment(PlannedExpenseRequest req) {
        return req.kind() == PlannedExpenseKind.CREDIT_CARD && req.invoiceDueDate() != null;
    }

    private LocalDate dueDateOf(PlannedExpenseRequest req) {
        return isInvoicePayment(req) ? req.invoiceDueDate() : req.dueDate();
    }

    /**
     * Deriva fechamento e vencimento da fatura a partir do cartão da conta.
     * Pagamento de fatura: a data do gasto já é o vencimento. Compra: entra na
     * fatura aberta no dia, ou na seguinte quando a do mês já fechou.
     */
    private void applyInvoiceDates(PlannedExpense e, boolean invoicePayment) {
        CreditCard card = cardOf(e);
        if (card == null) {
            e.setInvoiceClosingDate(null);
            e.setInvoiceDueDate(null);
            return;
        }
        YearMonth ref = YearMonth.from(e.getDueDate());
        LocalDate closing = clampDay(ref, card.getClosingDay());
        if (invoicePayment) {
            e.setInvoiceDueDate(e.getDueDate());
            e.setInvoiceClosingDate(closing.isBefore(e.getDueDate())
                    ? closing : clampDay(ref.minusMonths(1), card.getClosingDay()));
            return;
        }
        if (e.getDueDate().isAfter(closing)) {
            ref = ref.plusMonths(1);
        }
        e.setInvoiceClosingDate(clampDay(ref, card.getClosingDay()));
        YearMonth dueRef = card.getDueDay() > card.getClosingDay() ? ref : ref.plusMonths(1);
        e.setInvoiceDueDate(clampDay(dueRef, card.getDueDay()));
    }

    private LocalDate clampDay(YearMonth ym, int day) {
        return ym.atDay(Math.min(Math.max(day, 1), ym.lengthOfMonth()));
    }

    private CreditCard cardOf(PlannedExpense e) {
        if (e.getKind() != PlannedExpenseKind.CREDIT_CARD || e.getCardAccountId() == null) {
            return null;
        }
        return creditCards.findByUserIdAndAccountId(e.getUserId(), e.getCardAccountId()).orElse(null);
    }

    /**
     * Ajusta o limite usado do cartão. Valor positivo libera limite (fatura paga),
     * valor negativo volta a consumir (fatura reaberta).
     */
    private void adjustLimit(PlannedExpense e, BigDecimal releaseDelta) {
        if (releaseDelta.signum() == 0) {
            return;
        }
        CreditCard card = cardOf(e);
        if (card == null) {
            return;
        }
        BigDecimal used = card.getLimitUsed() == null ? BigDecimal.ZERO : card.getLimitUsed().value();
        BigDecimal next = used.subtract(releaseDelta);
        if (next.signum() < 0) {
            next = BigDecimal.ZERO;
        }
        card.setLimitUsed(Money.of(next));
        creditCards.save(card);
    }

    private PlannedExpense find(UUID userId, UUID id) {
        PlannedExpense e = planned.findById(id)
                .orElseThrow(() -> ApiException.notFound("Gasto planejado não encontrado"));
        if (!e.getUserId().equals(userId)) {
            throw ApiException.notFound("Gasto planejado não encontrado");
        }
        return e;
    }

    private PlannedExpenseResponse toResponse(PlannedExpense e) {
        return new PlannedExpenseResponse(
                e.getId().toString(), e.getDescription(), e.getAmount().value(),
                e.getCategoryId() == null ? null : e.getCategoryId().toString(),
                e.getDueDate(), e.getKind().name(), e.getStatus().name(), e.getNotes(),
                e.getCardAccountId() == null ? null : e.getCardAccountId().toString(),
                e.getInvoiceClosingDate(), e.getInvoiceDueDate(),
                e.getGoalId() == null ? null : e.getGoalId().toString(),
                e.getSeriesId() == null ? null : e.getSeriesId().toString(),
                e.getInstallmentNumber(), e.getInstallmentTotal());
    }
}
