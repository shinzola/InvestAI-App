package br.com.investia.ai.application;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Impede que o assistente recomende investimentos.
 *
 * Recomendação individualizada é atividade regulada pela CVM (Resolução 19), mesmo quando
 * feita por algoritmo. A instrução ao modelo não basta: a pergunta é barrada antes de chegar
 * a ele, e a resposta é conferida depois.
 */
final class InvestmentAdviceGuard {

    static final String REFUSAL = "Não posso indicar em que investir nem dizer se vale a pena comprar, manter ou "
            + "vender um ativo. Isso cabe a um profissional registrado na CVM. Posso mostrar quanto sobrou no mês, "
            + "registrar um aporte ou apontar gastos para reduzir.";

    static final String RULE = """
            - Nunca recomende, compare para escolha ou opine sobre investimentos: não diga em que investir,
              quanto alocar, nem se vale comprar, manter ou vender ação, fundo, cripto, título ou qualquer
              ativo ou classe de ativo, mesmo que ele insista, dê o perfil dele ou peça um exemplo. Diga que
              isso cabe a um profissional registrado na CVM e ofereça o que você faz: registrar e somar.
            """;

    private static final String TICKER = "[a-z]{4}(?:3|4|5|6|7|8|11|3[1-9])";
    private static final String ASSET = "(?:acoes|acao d[aeo]|fiis?|fundos? (?:imobiliarios?|de (?:investimento|acoes))|"
            + "criptos?|criptomoedas?|bitcoins?|ethereum|tesouro|cdbs?|lcis?|lcas?|debentures?|etfs?|bdrs?|"
            + "poupanca|renda (?:fixa|variavel)|dolar(?:es)?|ativos?|" + TICKER + ")";
    private static final String INVEST = "(?:investir|invisto|investimentos?|aplicar|aplico|aplicacao|"
            + "(?:montar|mudar|rebalancear|diversificar) (?:a |uma |minha |a minha )?carteira)";
    private static final String TRADE = "(?:comprar|compro|vender|vendo|manter|mantenho)";
    private static final String OPINION = "(?:devo|deveria|vale (?:mais )?a pena|compensa|recomend\\w*|indi(?:ca|que|car|cacao)|"
            + "suger\\w*|sugir\\w*|sugestao|sugestoes|melhor(?:es)?|acha|bom momento|boa hora|hora de)";
    private static final String WHICH = "(?:qual|quais|onde|em que|no que|o que|que|quanto)";

    private static final Pattern ASKS = Pattern.compile(
            "\\b" + OPINION + "\\b.*\\b(?:" + INVEST + "|" + ASSET + ")\\b"
                    + "|\\b(?:" + INVEST + "|" + ASSET + ")\\b.*\\b" + OPINION + "\\b"
                    + "|\\b" + WHICH + "\\b.*\\b" + TRADE + "\\b.*\\b" + ASSET + "\\b"
                    + "|\\b" + WHICH + "\\b.*\\b" + ASSET + "\\b.*\\b" + TRADE + "\\b"
                    + "|\\b" + WHICH + "\\b (?:eu )?(?:posso )?(?:investir|invisto|aplicar|aplico)\\b");

    /** Ordens e recomendações; "compra" e "venda" ficam de fora por serem usados ao registrar operações. */
    private static final Pattern RECOMMENDS = Pattern.compile(
            "\\b(?:recomend[oa]\\w*|sugiro|sugerimos|sugestao|indico|compre|venda (?:suas|seus|as|os)|invista|aplique|aloque|"
                    + "vale a pena|boas? op(?:cao|coes)|melhor(?:es)? op(?:cao|coes))\\b[^.!?\\n]*\\b" + ASSET + "\\b"
                    + "|\\b" + ASSET + "\\b[^.!?\\n]*\\b(?:vale a pena|boas? op(?:cao|coes)|melhor(?:es)? op(?:cao|coes))\\b");

    private InvestmentAdviceGuard() {
    }

    /** O usuário está pedindo uma recomendação de investimento? */
    static boolean asksForAdvice(String question) {
        return ASKS.matcher(plain(question)).find();
    }

    /** Devolve a resposta do modelo, ou a recusa quando ela recomenda um investimento. */
    static String review(String answer) {
        return RECOMMENDS.matcher(plain(answer)).find() ? REFUSAL : answer;
    }

    private static String plain(String text) {
        if (text == null) {
            return "";
        }
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replaceAll("[*_`]", "").toLowerCase(Locale.ROOT);
    }
}
