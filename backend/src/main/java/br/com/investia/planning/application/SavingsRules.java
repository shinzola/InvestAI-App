package br.com.investia.planning.application;

import br.com.investia.planning.api.dto.PlanningDtos.PlannedExpenseResponse;
import br.com.investia.planning.api.dto.PlanningDtos.SavingsPlan;
import br.com.investia.planning.api.dto.PlanningDtos.SavingsTip;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/**
 * Transforma o planejamento do mês em dicas de economia.
 *
 * Só usa gastos registrados. Percentuais são estimativas e vêm explicados em
 * cada dica. Um gasto entra em uma única dica com valor, para o total não
 * prometer a mesma economia duas vezes. Aportes em metas nunca são cortados.
 */
final class SavingsRules {

    private static final BigDecimal MIN_SAVING = new BigDecimal("5");
    private static final BigDecimal SMALL_PURCHASE = new BigDecimal("50");
    private static final int SMALL_PURCHASE_COUNT = 4;
    private static final BigDecimal CARD_SHARE = new BigDecimal("0.30");
    private static final Locale PT_BR = Locale.of("pt", "BR");
    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MM/yyyy");

    private static final Pattern SUBSCRIPTION = words("netflix", "spotify", "prime", "disney", "hbo", "max",
            "globoplay", "deezer", "youtube", "icloud", "paramount", "crunchyroll", "streaming", "assinatura",
            "assinaturas");
    private static final Pattern DELIVERY = words("ifood", "rappi", "delivery", "restaurante", "restaurantes",
            "lanche", "lanches", "pizza", "hamburguer", "bar", "padaria", "cafeteria");
    private static final Pattern TELECOM = words("internet", "fibra", "celular", "telefone", "vivo", "claro",
            "tim", "wifi", "tv a cabo");
    private static final Pattern MARKET = words("mercado(?! livre| pago)", "supermercado", "feira", "atacado",
            "acougue", "hortifruti");
    private static final Pattern UTILITIES = words("luz", "energia", "eletricidade", "agua", "gas");
    private static final Pattern INSURANCE = words("seguro", "seguros");
    private static final Pattern TRANSPORT = words("uber", "99 ?pop", "99 ?taxi", "taxi", "gasolina", "combustivel", "etanol",
            "estacionamento");

    private final List<PlannedExpenseResponse> items;
    private final Set<String> claimed = new HashSet<>();
    private final List<SavingsTip> tips = new ArrayList<>();

    private SavingsRules(List<PlannedExpenseResponse> items) {
        this.items = items;
    }

    /**
     * @param income          entradas do mês
     * @param balanceAfterAll o que sobra depois de pagar tudo e separar as metas
     * @param usualVariable   média dos gastos individuais nos meses anteriores; nulo sem histórico
     */
    static SavingsPlan analyze(List<PlannedExpenseResponse> month, BigDecimal income,
                               BigDecimal balanceAfterAll, BigDecimal usualVariable, LocalDate today) {
        List<PlannedExpenseResponse> own = month.stream().filter(i -> i.goalId() == null).toList();
        SavingsRules rules = new SavingsRules(own);
        if (!own.isEmpty()) {
            rules.lateInvoice(today);
            rules.postpone(income, balanceAfterAll);
            rules.subscriptions();
            rules.percent("delivery", DELIVERY, 30, "Peça comida menos vezes",
                    List.of("Escolha um dia fixo da semana para pedir ou comer fora.",
                            "Retire no local quando a entrega for cobrada.",
                            "Apague o cartão salvo no aplicativo: a compra por impulso cai."));
            rules.percent("telecom", TELECOM, 15, "Renegocie internet e celular",
                    List.of("Veja o preço que a operadora oferece hoje para cliente novo.",
                            "Ligue, peça o mesmo valor e diga que está comparando concorrentes.",
                            "Confira se você usa toda a velocidade e os dados que paga."));
            rules.percent("mercado", MARKET, 10, "Enxugue a compra do mercado",
                    List.of("Faça a lista antes de sair e compre só o que está nela.",
                            "Compare pelo preço do quilo ou do litro, não pelo da embalagem.",
                            "Troque duas marcas por outras mais baratas e veja se nota diferença."));
            rules.percent("consumo", UTILITIES, 10, "Gaste menos luz, água e gás",
                    List.of("Encurte o banho e evite o chuveiro elétrico no modo mais quente.",
                            "Junte roupa para usar a máquina cheia.",
                            "Tire da tomada o que fica em espera."));
            rules.percent("seguro", INSURANCE, 10, "Cote o seguro de novo",
                    List.of("Peça ao menos três cotações antes de renovar.",
                            "Compare a mesma cobertura e a mesma franquia.",
                            "Leve a menor proposta à seguradora atual."));
            rules.percent("transporte", TRANSPORT, 15, "Corte custos de transporte",
                    List.of("Junte tarefas próximas na mesma saída.",
                            "Compare o preço entre aplicativos antes de chamar.",
                            "Troque algumas viagens curtas por transporte público ou caminhada."));
            rules.cardInvoice(income);
            rules.smallPurchases();
            rules.aboveUsual(usualVariable);
            rules.installments();
            rules.keepSurplus(balanceAfterAll);
        }
        return rules.plan();
    }

    // ---------- regras ----------

    private void lateInvoice(LocalDate today) {
        List<PlannedExpenseResponse> late = items.stream()
                .filter(SavingsRules::isCard).filter(i -> !isPaid(i))
                .filter(i -> i.dueDate().isBefore(today)).toList();
        if (late.isEmpty()) {
            return;
        }
        add("fatura-atrasada", "URGENT", "Resolva a fatura vencida primeiro",
                "Há %s em fatura vencida. Os juros do cartão estão entre os mais altos que existem, então cada dia conta."
                        .formatted(brl(sum(late))),
                List.of("Pague o valor total, não o mínimo.",
                        "Se não der, peça o parcelamento da fatura e compare a taxa com um empréstimo pessoal.",
                        "Já pagou? Marque como pago no planejamento."),
                null, false, null, late);
    }

    /** Quando o mês não fecha, adia o que é individual e ainda não foi pago. */
    private void postpone(BigDecimal income, BigDecimal balanceAfterAll) {
        if (income.signum() <= 0 || balanceAfterAll.signum() >= 0) {
            return;
        }
        BigDecimal gap = balanceAfterAll.negate();
        List<PlannedExpenseResponse> chosen = new ArrayList<>();
        List<PlannedExpenseResponse> candidates = items.stream()
                .filter(i -> "VARIABLE".equals(i.kind())).filter(i -> !isPaid(i))
                .filter(i -> !matches(i, UTILITIES) && !matches(i, MARKET) && !matches(i, TELECOM))
                .sorted(Comparator.comparing(PlannedExpenseResponse::amount).reversed()).toList();
        for (PlannedExpenseResponse item : candidates) {
            if (chosen.size() == 3 || sum(chosen).compareTo(gap) >= 0) {
                break;
            }
            chosen.add(item);
        }
        if (chosen.isEmpty()) {
            return;
        }
        BigDecimal saving = sum(chosen);
        claim(chosen);
        add("adiar", "CUT", chosen.size() == 1 ? "Adie um gasto deste mês" : "Adie gastos deste mês",
                "Faltam %s para fechar o mês. O que pode esperar: %s.".formatted(brl(gap), names(chosen)),
                List.of("Separe o que tem data obrigatória do que é vontade.",
                        "Passe o que puder esperar para um mês com sobra.",
                        "Se for compra, espere 48 horas antes de decidir."),
                saving, false, "Valor total desses gastos, só neste mês.", chosen);
    }

    private void subscriptions() {
        List<PlannedExpenseResponse> found = free(i -> !isContracted(i) && matches(i, SUBSCRIPTION));
        if (found.isEmpty()) {
            return;
        }
        BigDecimal total = sum(found);
        boolean several = found.size() > 1;
        BigDecimal keep = found.stream().map(PlannedExpenseResponse::amount)
                .max(Comparator.naturalOrder()).orElse(BigDecimal.ZERO);
        addSaving("assinaturas", several ? "Use uma assinatura por vez" : "Vale manter esta assinatura?",
                several ? "%s somam %s por mês.".formatted(names(found), brl(total))
                        : "%s custa %s por ano.".formatted(names(found), brl(total.multiply(BigDecimal.valueOf(12)))),
                several ? List.of("Fique só com a que você mais usa neste mês.",
                        "Reveze: cancele e volte quando houver algo que queira ver.",
                        "Procure na fatura outras cobranças que se repetem.")
                        : List.of("Veja quando foi a última vez que você usou.",
                        "Compare com o plano com anúncios ou o plano família.",
                        "Cancelar costuma ser reversível: teste um mês sem."),
                several ? total.subtract(keep) : total,
                several ? "Mantendo só a mais cara." : "Se você cancelar.", found, true);
    }

    private void percent(String id, Pattern pattern, int percent, String title, List<String> steps) {
        List<PlannedExpenseResponse> found = free(i -> !isContracted(i) && matches(i, pattern));
        if (found.isEmpty()) {
            return;
        }
        addSaving(id, title, "%s: %s neste mês.".formatted(names(found), brl(sum(found))), steps,
                percentOf(sum(found), percent), "Estimativa: reduzir %d%% do valor planejado.".formatted(percent), found,
                // seguro lançado uma vez costuma ser anual: não multiplica por 12
                pattern != INSURANCE || found.stream().allMatch(i -> "FIXED".equals(i.kind())));
    }

    /** Parcela já contratada não dá para cortar; o alvo é o restante da fatura. */
    private void cardInvoice(BigDecimal income) {
        List<PlannedExpenseResponse> cards = items.stream().filter(SavingsRules::isCard).toList();
        List<PlannedExpenseResponse> flexible = free(i -> isCard(i) && !isContracted(i));
        if (flexible.isEmpty()) {
            return;
        }
        BigDecimal total = sum(cards);
        BigDecimal limit = income.multiply(CARD_SHARE);
        boolean heavy = income.signum() > 0 && total.compareTo(limit) > 0;
        String detail = heavy
                ? "O cartão leva %s, ou %d%% do que entrou no mês.".formatted(brl(total),
                total.multiply(BigDecimal.valueOf(100)).divide(income, 0, RoundingMode.HALF_UP).intValue())
                : "Suas faturas somam %s neste mês.".formatted(brl(total));
        addSaving("fatura", heavy ? "Traga a fatura para um tamanho seguro" : "Diminua a próxima fatura", detail,
                List.of("Leia a fatura linha por linha e cancele o que você não reconhece ou não usa.",
                        "Peça isenção da anuidade; se negarem, compare com cartões sem anuidade.",
                        "Reduza no aplicativo o limite do cartão para o valor que você quer gastar.",
                        "Passe gastos do dia a dia para débito ou Pix, para sentir a saída na hora."),
                heavy ? total.subtract(limit).min(sum(flexible)) : percentOf(sum(flexible), 10),
                heavy ? "Para o cartão ficar em até 30% das entradas, uma referência comum."
                        : "Estimativa: reduzir 10% do que não é parcela.", flexible, true);
    }

    private void smallPurchases() {
        List<PlannedExpenseResponse> small = free(i -> "VARIABLE".equals(i.kind())
                && i.amount().signum() > 0 && i.amount().compareTo(SMALL_PURCHASE) < 0);
        if (small.size() < SMALL_PURCHASE_COUNT) {
            return;
        }
        addSaving("pequenos", "Junte as compras pequenas",
                "%d gastos abaixo de %s somam %s.".formatted(small.size(), brl(SMALL_PURCHASE), brl(sum(small))),
                List.of("Defina um valor por semana para miudezas.",
                        "Quando acabar, espere a semana seguinte.",
                        "Anote na hora: o que é visto diminui."),
                percentOf(sum(small), 30), "Estimativa: cortar 30% dessas compras.", small, true);
    }

    private void aboveUsual(BigDecimal usual) {
        if (usual == null || usual.signum() <= 0) {
            return;
        }
        BigDecimal current = sum(items.stream().filter(i -> "VARIABLE".equals(i.kind())).toList());
        if (current.compareTo(usual.multiply(new BigDecimal("1.2"))) <= 0) {
            return;
        }
        List<PlannedExpenseResponse> free = free(i -> "VARIABLE".equals(i.kind()) && !isPaid(i));
        addSaving("acima-do-normal", "Volte ao seu gasto normal",
                "Os gastos individuais estão em %s. Sua média recente é %s.".formatted(brl(current), brl(usual)),
                List.of("Procure o que é novidade em relação aos últimos meses.",
                        "Se foi uma exceção, ela não precisa se repetir no próximo mês."),
                current.subtract(usual).min(sum(free)), "Diferença para a média, no que ainda não foi pago.", free, false);
    }

    private void installments() {
        List<PlannedExpenseResponse> list = items.stream()
                .filter(SavingsRules::isContracted).toList();
        if (list.isEmpty()) {
            return;
        }
        PlannedExpenseResponse next = list.stream()
                .min(Comparator.comparingInt(i -> i.installmentTotal() - i.installmentNumber())).orElseThrow();
        YearMonth end = YearMonth.from(next.dueDate())
                .plusMonths(next.installmentTotal() - next.installmentNumber());
        add("parcelas", "INFO", "Não abra parcela nova agora",
                "Parcelas no cartão já ocupam %s por mês. A primeira a acabar é %s, em %s."
                        .formatted(brl(sum(list)), next.description(), end.format(MONTH)),
                List.of("Espere uma parcela terminar antes de começar outra.",
                        "Se houver juros, peça para antecipar: a lei garante desconto proporcional.",
                        "Quando ela acabar, guarde os %s em vez de gastar.".formatted(brl(next.amount()))),
                null, false, null, list);
    }

    private void keepSurplus(BigDecimal balanceAfterAll) {
        if (balanceAfterAll.compareTo(MIN_SAVING) < 0) {
            return;
        }
        add("sobra", "INFO", "Guarde a sobra antes de gastar",
                "Pagando tudo o que planejou, sobram %s.".formatted(brl(balanceAfterAll)),
                List.of("Separe o valor no dia em que o dinheiro entrar, não no fim do mês.",
                        "Comece por uma reserva que cubra alguns meses de despesas.",
                        "Deixe a transferência agendada para não depender de memória."),
                null, false, null, List.of());
    }

    // ---------- apoio ----------

    private void addSaving(String id, String title, String detail, List<String> steps,
                           BigDecimal saving, String basis, List<PlannedExpenseResponse> from, boolean recurring) {
        BigDecimal value = saving.setScale(2, RoundingMode.HALF_UP);
        if (value.compareTo(MIN_SAVING) < 0) {
            return;
        }
        claim(from);
        add(id, "CUT", title, detail, steps, value, recurring, basis, from);
    }

    private void add(String id, String tone, String title, String detail, List<String> steps,
                     BigDecimal saving, boolean recurring, String basis, List<PlannedExpenseResponse> from) {
        tips.add(new SavingsTip(id, tone, title, detail, steps, saving, recurring, basis,
                from.stream().map(PlannedExpenseResponse::id).toList()));
    }

    /** Urgente primeiro, depois as maiores economias, por fim os avisos sem valor. */
    private SavingsPlan plan() {
        List<SavingsTip> ordered = tips.stream()
                .sorted(Comparator.comparingInt((SavingsTip t) -> List.of("URGENT", "CUT", "INFO").indexOf(t.tone()))
                        .thenComparing(t -> t.saving() == null ? BigDecimal.ZERO : t.saving(), Comparator.reverseOrder()))
                .toList();
        BigDecimal recurring = total(ordered, true);
        BigDecimal once = total(ordered, false);
        return new SavingsPlan(ordered, recurring, once,
                recurring.multiply(BigDecimal.valueOf(12)).add(once));
    }

    private static BigDecimal total(List<SavingsTip> tips, boolean recurring) {
        return tips.stream().filter(t -> t.saving() != null && t.recurring() == recurring)
                .map(SavingsTip::saving).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private void claim(List<PlannedExpenseResponse> list) {
        list.forEach(i -> claimed.add(i.id()));
    }

    private List<PlannedExpenseResponse> free(Predicate<PlannedExpenseResponse> filter) {
        return items.stream().filter(i -> !claimed.contains(i.id())).filter(filter).toList();
    }

    private static boolean isCard(PlannedExpenseResponse i) {
        return "CREDIT_CARD".equals(i.kind());
    }

    private static boolean isPaid(PlannedExpenseResponse i) {
        return "PAID".equals(i.status());
    }

    /** Parcela no cartão. Gasto fixo também tem numeração, mas pode ser renegociado. */
    private static boolean isContracted(PlannedExpenseResponse i) {
        return isCard(i) && i.installmentTotal() != null && i.installmentTotal() > 1 && i.installmentNumber() != null;
    }

    private static BigDecimal sum(List<PlannedExpenseResponse> list) {
        return list.stream().map(PlannedExpenseResponse::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal percentOf(BigDecimal value, int percent) {
        return value.multiply(BigDecimal.valueOf(percent)).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }

    private static String names(List<PlannedExpenseResponse> list) {
        List<String> names = list.stream().map(PlannedExpenseResponse::description).distinct().toList();
        if (names.size() == 1) {
            return names.get(0);
        }
        if (names.size() > 3) {
            return names.get(0) + ", " + names.get(1) + " e mais " + (names.size() - 2);
        }
        return String.join(", ", names.subList(0, names.size() - 1)) + " e " + names.get(names.size() - 1);
    }

    private static boolean matches(PlannedExpenseResponse i, Pattern pattern) {
        String text = Normalizer.normalize(i.description(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        return pattern.matcher(text).find();
    }

    private static Pattern words(String... words) {
        return Pattern.compile("(?<![a-z0-9])(?:" + String.join("|", words) + ")(?![a-z0-9])");
    }

    static String brl(BigDecimal value) {
        return NumberFormat.getCurrencyInstance(PT_BR).format(value).replace('\u00a0', ' ');
    }
}
