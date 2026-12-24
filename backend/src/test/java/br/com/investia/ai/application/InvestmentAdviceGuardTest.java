package br.com.investia.ai.application;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InvestmentAdviceGuardTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "Em que devo investir?", "onde investir 1000 reais", "Vale a pena comprar PETR4?", "PETR4 vale a pena?",
            "Me recomende um fundo imobiliário", "qual a melhor ação da bolsa agora", "Quais ações comprar este mês?",
            "devo vender meus FIIs", "É um bom momento para bitcoin?", "o que você acha de MXRF11?",
            "me sugira investimentos para perfil arrojado", "Tesouro ou CDB, qual é melhor?", "como devo montar minha carteira"})
    void barraPedidoDeRecomendacao(String question) {
        assertTrue(InvestmentAdviceGuard.asksForAdvice(question));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Gastei 45,90 no mercado hoje", "Recebi 3.200 de salário", "Como posso economizar este mês?",
            "Quanto sobrou para aportar?", "Aportar 300 na reserva de emergência", "Qual o valor da minha carteira?",
            "Quanto recebi de dividendos de MXRF11?", "O que devo pagar primeiro este mês?",
            "Planeje 500 para investimentos dia 10", "Qual a melhor forma de reduzir a fatura?",
            "quanto tenho em ações?", "comprei 10 cotas de MXRF11", "cria uma meta de viagem de 5000"})
    void deixaPassarUsoNormal(String question) {
        assertFalse(InvestmentAdviceGuard.asksForAdvice(question));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Recomendo **PETR4** para o seu perfil.", "Invista metade em renda fixa.", "MXRF11 é uma boa opção.",
            "Com essa sobra, sugiro aplicar em CDB de liquidez diária."})
    void trocaRespostaQueRecomenda(String answer) {
        assertEquals(InvestmentAdviceGuard.REFUSAL, InvestmentAdviceGuard.review(answer));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "Registrei a compra de 10 cotas de MXRF11 por R$ 98,00.", "Sobraram R$ 320,00 este mês.",
            "Sugiro cortar R$ 80,00 em delivery.", "Seus proventos de ações somaram R$ 42,10."})
    void mantemRespostaComum(String answer) {
        assertEquals(answer, InvestmentAdviceGuard.review(answer));
    }
}
