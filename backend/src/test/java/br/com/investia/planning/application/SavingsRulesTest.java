package br.com.investia.planning.application;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.investia.planning.api.dto.PlanningDtos.PlannedExpenseResponse;
import br.com.investia.planning.api.dto.PlanningDtos.SavingsPlan;
import br.com.investia.planning.api.dto.PlanningDtos.SavingsTip;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SavingsRulesTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 20);

    private static PlannedExpenseResponse item(String name, String amount, String kind, String status,
                                               String goal, Integer number, Integer total, int day) {
        return new PlannedExpenseResponse(UUID.randomUUID().toString(), name, new BigDecimal(amount), null,
                LocalDate.of(2026, 12, day), kind, status, null, null, null, null, goal, null, number, total);
    }

    private static PlannedExpenseResponse open(String name, String amount, String kind) {
        return item(name, amount, kind, "PLANNED", null, null, null, 28);
    }

    private static SavingsPlan analyze(String income, String balance, String usual, PlannedExpenseResponse... items) {
        return SavingsRules.analyze(List.of(items), new BigDecimal(income), new BigDecimal(balance),
                usual == null ? null : new BigDecimal(usual), TODAY);
    }

    private static SavingsTip tip(SavingsPlan plan, String id) {
        return plan.tips().stream().filter(t -> t.id().equals(id)).findFirst().orElse(null);
    }

    @Test
    @DisplayName("sem gastos não há dicas")
    void vazio() {
        assertThat(analyze("5000", "5000", null).tips()).isEmpty();
    }

    @Test
    @DisplayName("várias assinaturas: economiza tudo menos a mais cara")
    void assinaturas() {
        SavingsPlan plan = analyze("5000", "4900", null,
                open("Netflix", "44.90", "FIXED"), open("Spotify", "21.90", "FIXED"), open("Disney+", "33.90", "FIXED"));
        assertThat(tip(plan, "assinaturas").saving()).isEqualByComparingTo("55.80");
        assertThat(plan.monthSaving()).isEqualByComparingTo("55.80");
        assertThat(plan.yearSaving()).isEqualByComparingTo("669.60");
    }

    @Test
    @DisplayName("fatura pesada: o alvo é 30% das entradas")
    void faturaPesada() {
        SavingsPlan plan = analyze("4000", "0", null, open("Fatura Banco Azul", "1800", "CREDIT_CARD"));
        assertThat(tip(plan, "fatura").saving()).isEqualByComparingTo("600");
        assertThat(tip(plan, "fatura").detail()).contains("45%");
    }

    @Test
    @DisplayName("parcela contratada não entra como corte")
    void parcelaNaoECorte() {
        SavingsPlan plan = analyze("1000", "0", null,
                item("Mercado parcelado", "900", "CREDIT_CARD", "PLANNED", null, 2, 5, 28));
        assertThat(tip(plan, "fatura")).isNull();
        assertThat(tip(plan, "mercado")).isNull();
        assertThat(tip(plan, "parcelas").detail()).contains("03/2027");
        assertThat(plan.yearSaving()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("um gasto nunca é economizado duas vezes")
    void semContagemDupla() {
        SavingsPlan plan = analyze("1000", "-100", "50",
                open("iFood", "300", "VARIABLE"), open("Tênis", "200", "VARIABLE"), open("Netflix no cartão", "60", "CREDIT_CARD"));
        List<String> used = plan.tips().stream().filter(t -> t.saving() != null)
                .flatMap(t -> t.expenseIds().stream()).toList();
        assertThat(used).doesNotHaveDuplicates();
        assertThat(plan.monthSaving().add(plan.onceSaving())).isLessThanOrEqualTo(new BigDecimal("560"));
    }

    @Test
    @DisplayName("adiar vale só uma vez e ignora o que já foi pago")
    void adiar() {
        SavingsPlan plan = analyze("1000", "-150", null,
                open("Tênis", "200", "VARIABLE"),
                item("Presente", "500", "VARIABLE", "PAID", null, null, null, 10));
        assertThat(tip(plan, "adiar").saving()).isEqualByComparingTo("200");
        assertThat(plan.monthSaving()).isEqualByComparingTo("0");
        assertThat(plan.yearSaving()).isEqualByComparingTo("200");
    }

    @Test
    @DisplayName("aporte em meta não é tratado como gasto")
    void metaIntocada() {
        assertThat(analyze("1000", "500", null,
                item("Meta: seguro do carro", "300", "VARIABLE", "PAID", "meta", null, null, 5)).tips()).isEmpty();
    }

    @Test
    @DisplayName("fatura vencida vem antes de tudo")
    void vencida() {
        SavingsPlan plan = analyze("5000", "1000", null,
                item("Fatura Banco Azul", "800", "CREDIT_CARD", "PLANNED", null, null, null, 5),
                open("Mercado", "900", "VARIABLE"));
        assertThat(plan.tips().get(0).id()).isEqualTo("fatura-atrasada");
    }

    @Test
    @DisplayName("palavra parecida não confunde a categoria")
    void palavraInteira() {
        SavingsPlan plan = analyze("5000", "1000", null,
                open("Mercado Livre", "300", "VARIABLE"), open("Barbeiro", "60", "VARIABLE"), open("Aluguel", "1500", "FIXED"));
        assertThat(tip(plan, "mercado")).isNull();
        assertThat(tip(plan, "delivery")).isNull();
        assertThat(plan.monthSaving()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("acima da média usa só o que ainda não foi pago")
    void acimaDaMedia() {
        SavingsPlan plan = analyze("5000", "1000", "400",
                open("Tênis", "100", "VARIABLE"), item("Presente", "700", "VARIABLE", "PAID", null, null, null, 10));
        assertThat(tip(plan, "acima-do-normal").saving()).isEqualByComparingTo("100");
        assertThat(plan.monthSaving()).isEqualByComparingTo("0");
    }
}
