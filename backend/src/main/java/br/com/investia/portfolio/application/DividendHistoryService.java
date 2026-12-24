package br.com.investia.portfolio.application;

import br.com.investia.portfolio.api.dto.PortfolioDtos.AssetSearchResult;
import br.com.investia.portfolio.infrastructure.brapi.BrapiQuoteClient;
import br.com.investia.portfolio.infrastructure.brapi.BrapiQuoteClient.PaidDistribution;
import br.com.investia.shared.domain.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

/** O que uma ação ou fundo já pagou por cota: base da simulação de proventos. */
@Service
@RequiredArgsConstructor
public class DividendHistoryService {

    private final BrapiQuoteClient brapi;

    /**
     * @param payments       pagamentos dos últimos 12 meses, do mais recente ao mais antigo
     * @param last12mPerUnit soma desses pagamentos, por cota
     * @param price          última cotação, ou null quando o provedor não informa
     */
    public record History(String ticker, String type, LocalDate lastPaymentDate, BigDecimal lastPaymentPerUnit,
                          List<PaidDistribution> payments, BigDecimal last12mPerUnit, BigDecimal price) {
    }

    public History history(String rawTicker, String rawType) {
        String ticker = rawTicker.trim().toUpperCase(Locale.ROOT);
        String type = rawType.trim().toUpperCase(Locale.ROOT);
        if (!ticker.matches("[A-Z0-9]{4,12}")) {
            throw ApiException.business("Informe um ticker válido, como MXRF11 ou PETR4");
        }
        if (!type.equals("ACAO") && !type.equals("FII")) {
            throw ApiException.business("Tipo deve ser ACAO ou FII");
        }
        List<PaidDistribution> paid = brapi.paidDistributions(List.of(ticker), type.equals("FII"))
                .getOrDefault(ticker, List.of());
        if (paid.isEmpty()) {
            throw ApiException.notFound("Nenhum pagamento encontrado para " + ticker);
        }
        LocalDate since = LocalDate.now().minusYears(1);
        List<PaidDistribution> recent = paid.stream().filter(p -> p.paymentDate().isAfter(since)).toList();
        BigDecimal total = recent.stream().map(PaidDistribution::perUnit).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new History(ticker, type, paid.get(0).paymentDate(), paid.get(0).perUnit(), recent, total,
                price(ticker, type));
    }

    /** A cotação só complementa a simulação: sem ela, o resto continua valendo. */
    private BigDecimal price(String ticker, String type) {
        try {
            return brapi.search(ticker, type).stream()
                    .filter(a -> ticker.equalsIgnoreCase(a.ticker()))
                    .map(AssetSearchResult::price)
                    .filter(java.util.Objects::nonNull)
                    .findFirst().orElse(null);
        } catch (ApiException e) {
            return null;
        }
    }
}
