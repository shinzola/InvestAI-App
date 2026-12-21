package br.com.investia.planning.application;

import br.com.investia.accounts.domain.CreditCard;
import br.com.investia.accounts.infrastructure.jpa.CreditCardJpaRepository;
import br.com.investia.goals.infrastructure.jpa.GoalContributionJpaRepository;
import br.com.investia.goals.infrastructure.jpa.GoalJpaRepository;
import br.com.investia.planning.api.dto.PlanningDtos.PlannedExpenseRequest;
import br.com.investia.planning.api.dto.PlanningDtos.PlannedExpenseResponse;
import br.com.investia.planning.domain.PlannedExpense;
import br.com.investia.planning.domain.PlannedExpenseKind;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class PlanningCardInvoiceTest {

    @Mock private PlannedExpenseJpaRepository planned;
    @Mock private TransactionQueryPort transactions;
    @Mock private CreditCardJpaRepository creditCards;
    @Mock private GoalJpaRepository goals;
    @Mock private GoalContributionJpaRepository contributions;
    @InjectMocks private PlanningService service;

    private final UUID user = UUID.randomUUID();
    private final Map<UUID, PlannedExpense> stored = new HashMap<>();

    @BeforeEach
    void setUp() {
        lenient().when(planned.save(any())).thenAnswer(call -> {
            PlannedExpense e = call.getArgument(0);
            if (e.getId() == null) {
                e.setId(UUID.randomUUID());
            }
            stored.put(e.getId(), e);
            return e;
        });
        lenient().when(planned.findById(any()))
                .thenAnswer(call -> Optional.ofNullable(stored.get(call.<UUID>getArgument(0))));
    }

    private CreditCard card(int closingDay, int dueDay) {
        CreditCard card = CreditCard.builder().userId(user).accountId(UUID.randomUUID())
                .closingDay((short) closingDay).dueDay((short) dueDay)
                .limitTotal(Money.of("5000")).build();
        lenient().when(creditCards.findByUserIdAndAccountId(user, card.getAccountId()))
                .thenReturn(Optional.of(card));
        return card;
    }

    private PlannedExpenseRequest request(CreditCard card, String amount, LocalDate purchase,
                                          LocalDate invoiceDue, Integer months) {
        return new PlannedExpenseRequest("Fatura", new BigDecimal(amount), null,
                purchase == null ? invoiceDue : purchase, PlannedExpenseKind.CREDIT_CARD,
                null, null, card.getAccountId(), months, invoiceDue);
    }

    @Test
    void faturaVenceNaDataEscolhidaMesmoQuandoFechaNoMesAnterior() {
        CreditCard card = card(25, 5);

        PlannedExpenseResponse r = service.create(user,
                request(card, "300", null, LocalDate.of(2027, 1, 5), null)).get(0);

        assertThat(r.dueDate()).isEqualTo("2027-01-05");
        assertThat(r.invoiceDueDate()).isEqualTo("2027-01-05");
        assertThat(r.invoiceClosingDate()).isEqualTo("2026-12-25");
    }

    @Test
    void parcelasViramUmaFaturaPorMesEPagarLiberaSoAParcela() {
        CreditCard card = card(3, 31);

        List<PlannedExpenseResponse> list = service.create(user,
                request(card, "100", null, LocalDate.of(2026, 12, 31), 3));

        assertThat(list).extracting(PlannedExpenseResponse::dueDate).containsExactly(
                LocalDate.of(2026, 12, 31), LocalDate.of(2027, 1, 31), LocalDate.of(2027, 2, 28));
        assertThat(list).extracting(PlannedExpenseResponse::installmentNumber).containsExactly(1, 2, 3);
        assertThat(card.getLimitUsed().value()).isEqualByComparingTo("300");

        service.togglePaid(user, UUID.fromString(list.get(0).id()));
        assertThat(card.getLimitUsed().value()).isEqualByComparingTo("200");
    }

    @Test
    void compraDepoisDoFechamentoVaiParaAFaturaSeguinte() {
        CreditCard card = card(3, 10);

        PlannedExpenseResponse after = service.create(user,
                request(card, "310", LocalDate.of(2026, 12, 20), null, null)).get(0);
        PlannedExpenseResponse before = service.create(user,
                request(card, "50", LocalDate.of(2026, 12, 2), null, null)).get(0);

        assertThat(after.invoiceDueDate()).isEqualTo("2027-01-10");
        assertThat(before.invoiceDueDate()).isEqualTo("2026-12-10");
    }

    @Test
    void trocarAContaMoveOLimiteEntreOsCartoes() {
        CreditCard first = card(3, 10);
        CreditCard second = card(3, 10);
        LocalDate due = LocalDate.of(2027, 1, 10);
        String id = service.create(user, request(first, "200", null, due, null)).get(0).id();

        service.update(user, UUID.fromString(id), request(second, "250", null, due, null));

        assertThat(first.getLimitUsed().value()).isEqualByComparingTo("0");
        assertThat(second.getLimitUsed().value()).isEqualByComparingTo("250");
    }

    @Test
    void recusaContaSemCartao() {
        CreditCard unknown = CreditCard.builder().accountId(UUID.randomUUID()).build();

        assertThatThrownBy(() -> service.create(user,
                request(unknown, "10", null, LocalDate.of(2027, 1, 10), null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("não tem cartão");
    }
}
