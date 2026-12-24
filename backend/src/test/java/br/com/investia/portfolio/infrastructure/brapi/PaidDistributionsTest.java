package br.com.investia.portfolio.infrastructure.brapi;

import br.com.investia.portfolio.infrastructure.brapi.BrapiQuoteClient.PaidDistribution;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PaidDistributionsTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 24);
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void fundoUsaOUltimoRendimentoJaPago() throws Exception {
        var paid = BrapiQuoteClient.parsePaid(mapper.readTree("""
                {"dividends":[
                  {"symbol":"MXRF11","label":"RENDIMENTO","rate":0.2,"paymentDate":"2027-01-15T03:00:00.000Z"},
                  {"symbol":"MXRF11","label":"AMORTIZACAO","rate":5,"paymentDate":"2026-12-20T03:00:00.000Z"},
                  {"symbol":"MXRF11","label":"RENDIMENTO","rate":0.1,"paymentDate":"2026-10-15T03:00:00.000Z"},
                  {"symbol":"MXRF11","label":"RENDIMENTO","rate":0.095,"paymentDate":"2026-12-14T03:00:00.000Z"}]}
                """), true, TODAY).get("MXRF11");
        assertEquals(2, paid.size());
        assertEquals(new PaidDistribution(LocalDate.of(2026, 12, 14), new BigDecimal("0.095")), paid.get(0));
        assertEquals(0, new BigDecimal("9.50").compareTo(paid.get(0).perUnit().multiply(BigDecimal.valueOf(100))));
    }

    @Test
    void acaoSomaDividendoEJcpDoMesmoDia() throws Exception {
        List<PaidDistribution> paid = BrapiQuoteClient.parsePaid(mapper.readTree("""
                {"results":[{"symbol":"PETR4","data":{"cashDividends":[
                  {"label":"JCP","rate":0.2,"paymentDate":"2026-12-21"},
                  {"label":"DIVIDENDO","rate":0.5,"paymentDate":"2026-12-21"},
                  {"label":"DIVIDENDO","rate":9,"paymentDate":null}]}}]}
                """), false, TODAY).get("PETR4");
        assertEquals(List.of(new PaidDistribution(LocalDate.of(2026, 12, 21), new BigDecimal("0.7"))), paid);
    }
}
