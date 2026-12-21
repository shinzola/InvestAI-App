package br.com.investia.portfolio.infrastructure.brapi;

import br.com.investia.portfolio.api.dto.PortfolioDtos.QuoteLookupResponse;
import br.com.investia.shared.domain.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import br.com.investia.portfolio.api.dto.PortfolioDtos.AssetSearchResult;

/** Consulta de cotações atuais na brapi. Token opcional para símbolos liberados no plano público. */
@Slf4j
@Component
public class BrapiQuoteClient {
    private static final String API_URL = "https://brapi.dev/api/v2/stocks/quote?symbols=";
    private final ObjectMapper mapper;
    private final String apiToken;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    public BrapiQuoteClient(ObjectMapper mapper,
                            @Value("${app.market-data.brapi-token:}") String apiToken) {
        this.mapper = mapper;
        this.apiToken = apiToken == null ? "" : apiToken.trim();
    }

    public List<AssetSearchResult> search(String rawQuery, String assetType) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        if (query.length() < 2 || query.length() > 60) {
            throw ApiException.business("Digite pelo menos 2 caracteres para buscar ativos");
        }
        boolean funds = "FII".equalsIgnoreCase(assetType);
        String providerType = funds ? "fund" : "stock";
        String url = "https://brapi.dev/api/v2/tickers?search="
                + URLEncoder.encode(query, StandardCharsets.UTF_8)
                + "&type=" + providerType + "&limit=12";
        HttpRequest.Builder request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(12))
                .header("Accept", "application/json")
                .GET();
        if (!apiToken.isBlank()) {
            request.header("Authorization", "Bearer " + apiToken);
        }
        try {
            HttpResponse<String> response = httpClient.send(request.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Busca de ativos na brapi retornou HTTP {}", response.statusCode());
                throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                        "Não foi possível buscar ativos agora. Tente novamente mais tarde.");
            }
            JsonNode results = mapper.readTree(response.body()).path("results");
            List<AssetSearchResult> matches = new ArrayList<>();
            if (results.isArray()) {
                for (JsonNode item : results) {
                    if (!item.path("isActive").asBoolean(true)) continue;
                    String symbol = item.path("symbol").asText("");
                    if (symbol.isBlank()) continue;
                    String name = item.path("name").asText(symbol);
                    JsonNode priceNode = item.path("quote").path("lastPrice");
                    BigDecimal price = priceNode.isNumber() ? priceNode.decimalValue() : null;
                    matches.add(new AssetSearchResult(symbol, name,
                            funds ? "FII" : "ACAO", item.path("subType").asText(""), price, "brapi"));
                }
            }
            return matches;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Busca interrompida. Tente novamente.");
        } catch (IOException e) {
            log.warn("Falha ao buscar ativos na brapi: {}", e.getMessage());
            throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Provedor de ativos indisponível. Tente novamente mais tarde.");
        }
    }

    public record PaidDistribution(LocalDate paymentDate, BigDecimal perUnit) {}

    /** Último provento efetivamente pago por símbolo; eventos futuros e amortizações são excluídos. */
    public Map<String, PaidDistribution> lastPaidDistributions(List<String> symbols, boolean funds) {
        if (symbols == null || symbols.isEmpty()) return Map.of();
        String endpoint = funds
                ? "https://brapi.dev/api/v2/fii/dividends?symbols="
                : "https://brapi.dev/api/v2/stocks/dividends?symbols=";
        String joined = String.join(",", symbols.stream().distinct().limit(20).toList());
        HttpRequest.Builder request = HttpRequest.newBuilder()
                .uri(URI.create(endpoint + URLEncoder.encode(joined, StandardCharsets.UTF_8)))
                .timeout(Duration.ofSeconds(6))
                .header("Accept", "application/json")
                .GET();
        if (!apiToken.isBlank()) request.header("Authorization", "Bearer " + apiToken);
        try {
            HttpResponse<String> response = httpClient.send(request.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Consulta de últimos proventos na brapi retornou HTTP {}", response.statusCode());
                return Map.of();
            }
            JsonNode root = mapper.readTree(response.body());
            Map<String, PaidDistribution> latest = new LinkedHashMap<>();
            if (funds) {
                JsonNode events = root.path("dividends");
                if (events.isArray()) {
                    for (JsonNode event : events) {
                        if (!"RENDIMENTO".equalsIgnoreCase(event.path("label").asText())) continue;
                        String ticker = event.path("symbol").asText("").toUpperCase();
                        BigDecimal rate = event.path("rawRate").isNumber()
                                ? event.path("rawRate").decimalValue()
                                : event.path("rate").isNumber() ? event.path("rate").decimalValue() : null;
                        recordPaid(latest, ticker, event.path("paymentDate").asText(""), rate);
                    }
                }
            } else {
                JsonNode results = root.path("results");
                if (results.isArray()) {
                    for (JsonNode result : results) {
                        String ticker = result.path("symbol").asText("").toUpperCase();
                        JsonNode events = result.path("data").path("cashDividends");
                        if (!events.isArray()) continue;
                        for (JsonNode event : events) {
                            String label = event.path("label").asText("");
                            if (!"DIVIDENDO".equalsIgnoreCase(label) && !"JCP".equalsIgnoreCase(label)) continue;
                            BigDecimal rate = event.path("rawRate").isNumber()
                                    ? event.path("rawRate").decimalValue()
                                    : event.path("rate").isNumber() ? event.path("rate").decimalValue() : null;
                            recordPaid(latest, ticker, event.path("paymentDate").asText(""), rate);
                        }
                    }
                }
            }
            return latest;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("Consulta de proventos interrompida");
            return Map.of();
        } catch (IOException | RuntimeException e) {
            log.warn("Falha ao consultar últimos proventos na brapi: {}", e.getMessage());
            return Map.of();
        }
    }

    private static void recordPaid(Map<String, PaidDistribution> latest, String ticker,
                                   String rawDate, BigDecimal rate) {
        if (ticker.isBlank() || rate == null || rate.signum() <= 0 || rawDate.length() < 10) return;
        try {
            LocalDate date = LocalDate.parse(rawDate.substring(0, 10));
            if (date.isAfter(LocalDate.now())) return;
            PaidDistribution current = latest.get(ticker);
            if (current == null || date.isAfter(current.paymentDate())) {
                latest.put(ticker, new PaidDistribution(date, rate));
            } else if (date.equals(current.paymentDate())) {
                latest.put(ticker, new PaidDistribution(date, current.perUnit().add(rate)));
            }
        } catch (java.time.format.DateTimeParseException ignored) {
            // Respostas sem uma data de pagamento válida não contam como pagamento realizado.
        }
    }

    public QuoteLookupResponse quote(String rawSymbol) {
        String symbol = rawSymbol == null ? "" : rawSymbol.trim().toUpperCase();
        if (!symbol.matches("[A-Z0-9]{4,12}")) {
            throw ApiException.business("Informe um ticker válido, como PETR4 ou HGLG11");
        }

        HttpRequest.Builder request = HttpRequest.newBuilder()
                .uri(URI.create(API_URL + URLEncoder.encode(symbol, StandardCharsets.UTF_8)))
                .timeout(Duration.ofSeconds(12))
                .header("Accept", "application/json")
                .GET();
        if (!apiToken.isBlank()) {
            request.header("Authorization", "Bearer " + apiToken);
        }

        try {
            HttpResponse<String> response = httpClient.send(request.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 404) {
                throw ApiException.notFound("Ticker não encontrado ou cotação indisponível: " + symbol);
            }
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Provedor de cotação retornou HTTP {}", response.statusCode());
                throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                        "Não foi possível consultar a cotação agora. Tente novamente mais tarde.");
            }

            JsonNode results = mapper.readTree(response.body()).path("results");
            JsonNode result = null;
            if (results.isArray()) {
                for (JsonNode candidate : results) {
                    String returnedSymbol = candidate.path("symbol").asText("");
                    if (symbol.equalsIgnoreCase(returnedSymbol)) {
                        result = candidate;
                        break;
                    }
                }
            }
            if (result == null) {
                throw ApiException.notFound("Ticker não encontrado ou cotação indisponível: " + symbol);
            }
            JsonNode data = result.path("data").isObject() ? result.path("data") : result;
            JsonNode priceNode = data.path("regularMarketPrice");
            if (!priceNode.isNumber() || priceNode.decimalValue().signum() <= 0) {
                throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                        "O provedor não retornou um preço válido para " + symbol);
            }

            String updatedAt = data.path("regularMarketTime").asText("");
            if (updatedAt.isBlank()) {
                updatedAt = data.path("updatedAt").asText("");
            }
            return new QuoteLookupResponse(symbol, priceNode.decimalValue(), updatedAt, "brapi");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Consulta de cotação interrompida. Tente novamente.");
        } catch (IOException e) {
            log.warn("Falha ao consultar provedor de cotação: {}", e.getMessage());
            throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Provedor de cotação indisponível. Tente novamente mais tarde.");
        }
    }
}
