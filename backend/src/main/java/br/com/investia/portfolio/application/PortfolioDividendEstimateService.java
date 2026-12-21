package br.com.investia.portfolio.application;

import br.com.investia.portfolio.api.dto.PortfolioDtos.PositionResponse;
import br.com.investia.portfolio.infrastructure.brapi.BrapiQuoteClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
public class PortfolioDividendEstimateService {
    private final PortfolioService portfolio;
    private final BrapiQuoteClient brapi;

    public record Item(String assetId, String ticker, String name, String type, BigDecimal quantity,
                       java.time.LocalDate lastPaymentDate, BigDecimal lastPaymentPerUnit,
                       BigDecimal estimatedMonthly, String source) {}

    public record Estimate(BigDecimal estimatedMonthlyTotal, List<Item> positions,
                           String basis, boolean isEstimate) {}

    private Map<String, BrapiQuoteClient.PaidDistribution> fetchBatches(List<String> symbols, boolean funds) {
        Map<String, BrapiQuoteClient.PaidDistribution> result = new LinkedHashMap<>();
        for (int i = 0; i < symbols.size(); i += 20) {
            result.putAll(brapi.lastPaidDistributions(symbols.subList(i, Math.min(i + 20, symbols.size())), funds));
        }
        return result;
    }

    private Map<String, BrapiQuoteClient.PaidDistribution> await(
            CompletableFuture<Map<String, BrapiQuoteClient.PaidDistribution>> future) {
        try {
            return future.get(8, TimeUnit.SECONDS);
        } catch (Exception e) {
            future.cancel(true);
            return Map.of();
        }
    }

    public Estimate estimate(UUID userId) {
        List<PositionResponse> positions = portfolio.listPositions(userId).stream()
                .filter(p -> p.quantity().signum() > 0)
                .filter(p -> "ACAO".equals(p.type()) || "FII".equals(p.type()))
                .toList();
        List<String> stocks = positions.stream().filter(p -> "ACAO".equals(p.type()))
                .map(PositionResponse::ticker).toList();
        List<String> funds = positions.stream().filter(p -> "FII".equals(p.type()))
                .map(PositionResponse::ticker).toList();

        CompletableFuture<Map<String, BrapiQuoteClient.PaidDistribution>> stockFuture =
                CompletableFuture.supplyAsync(() -> fetchBatches(stocks, false));
        CompletableFuture<Map<String, BrapiQuoteClient.PaidDistribution>> fundFuture =
                CompletableFuture.supplyAsync(() -> fetchBatches(funds, true));
        Map<String, BrapiQuoteClient.PaidDistribution> latest = new LinkedHashMap<>();
        latest.putAll(await(stockFuture));
        latest.putAll(await(fundFuture));

        List<Item> items = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (PositionResponse p : positions) {
            BrapiQuoteClient.PaidDistribution payment = latest.get(p.ticker().toUpperCase());
            BigDecimal estimate = payment == null ? null
                    : p.quantity().multiply(payment.perUnit()).setScale(2, RoundingMode.HALF_UP);
            if (estimate != null) total = total.add(estimate);
            items.add(new Item(p.assetId(), p.ticker(), p.name(), p.type(), p.quantity(),
                    payment == null ? null : payment.paymentDate(),
                    payment == null ? null : payment.perUnit(), estimate,
                    payment == null ? null : "brapi"));
        }
        return new Estimate(total.setScale(2, RoundingMode.HALF_UP), List.copyOf(items),
                "Quantidade atual × último pagamento por cota/ação já realizado; projeção mensal indicativa.", true);
    }
}
