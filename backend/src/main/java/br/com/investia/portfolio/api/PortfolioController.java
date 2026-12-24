package br.com.investia.portfolio.api;

import br.com.investia.identity.infrastructure.security.SecurityUtils;
import br.com.investia.portfolio.api.dto.PortfolioDtos.*;
import br.com.investia.portfolio.application.DividendHistoryService;
import br.com.investia.portfolio.application.PortfolioService;
import br.com.investia.portfolio.application.PortfolioDividendEstimateService;
import br.com.investia.portfolio.infrastructure.brapi.BrapiQuoteClient;
import br.com.investia.reports.application.PortfolioReportService;
import br.com.investia.billing.application.PlanService;
import br.com.investia.billing.domain.PlanFeature;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.nio.charset.StandardCharsets;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Tag(name = "Carteira", description = "Ativos, operações, posições e cotações")
@RestController
@RequestMapping("/api/v1/portfolio")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
public class PortfolioController {

    private final PortfolioService service;
    private final BrapiQuoteClient quoteClient;
    private final PortfolioDividendEstimateService dividendEstimates;
    private final DividendHistoryService dividendHistory;
    private final PortfolioReportService portfolioReports;
    private final PlanService plans;

    // ---- Ativos ----

    @Operation(summary = "Lista ativos")
    @GetMapping("/assets")
    public List<AssetResponse> assets() {
        return service.listAssets(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Cadastra ativo")
    @PostMapping("/assets")
    @ResponseStatus(HttpStatus.CREATED)
    public AssetResponse createAsset(@Valid @RequestBody AssetRequest req) {
        return service.createAsset(SecurityUtils.currentUserId(), req);
    }

    @Operation(summary = "Remove ativo")
    @DeleteMapping("/assets/{id}")
    public ResponseEntity<Void> deleteAsset(@PathVariable UUID id) {
        service.deleteAsset(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    // ---- Operações ----

    @Operation(summary = "Lista operações (opcionalmente por ativo)")
    @GetMapping("/operations")
    public List<OperationResponse> operations(@RequestParam(required = false) UUID assetId) {
        return service.listOperations(SecurityUtils.currentUserId(), assetId);
    }

    @Operation(summary = "Registra operação (compra/venda) e consolida posição")
    @PostMapping("/operations")
    @ResponseStatus(HttpStatus.CREATED)
    public OperationResponse registerOperation(@Valid @RequestBody OperationRequest req) {
        return service.registerOperation(SecurityUtils.currentUserId(), req);
    }

    // ---- Posições ----

    @Operation(summary = "Posições consolidadas com P&L")
    @GetMapping("/positions")
    public List<PositionResponse> positions() {
        return service.listPositions(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Estimativa mensal de proventos baseada no último pagamento realizado")
    @GetMapping("/dividend-estimate")
    public PortfolioDividendEstimateService.Estimate dividendEstimate() {
        return dividendEstimates.estimate(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Proventos pagos por cota nos últimos 12 meses, para simular recebimentos")
    @GetMapping("/dividend-history")
    public DividendHistoryService.History dividendHistory(@RequestParam String ticker, @RequestParam String type) {
        return dividendHistory.history(ticker, type);
    }

    @Operation(summary = "Exporta posicoes adquiridas de acoes, fundos/Fiagros ou ambos em PDF")
    @GetMapping(value = "/positions/report", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> positionsPdf(@RequestParam(defaultValue = "ALL") String type) {
        String normalizedType = type.trim().toUpperCase();
        if (!List.of("ALL", "ACAO", "FII").contains(normalizedType)) {
            throw br.com.investia.shared.domain.ApiException.business("Filtro deve ser ALL, ACAO ou FII");
        }
        var userId = SecurityUtils.currentUserId();
        plans.require(userId, PlanFeature.PDF_REPORTS);
        byte[] body = portfolioReports.positionsPdf(userId, normalizedType);
        String filename = "carteira-" + normalizedType.toLowerCase() + ".pdf";
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(filename, StandardCharsets.UTF_8).build().toString())
                .body(body);
    }

    // ---- Cotações ----

    @Operation(summary = "Busca ações, FIIs e Fiagros pelo ticker/nome e retorna a última cotação")
    @GetMapping("/assets/search")
    public List<AssetSearchResult> searchAssets(@RequestParam String query, @RequestParam String type) {
        if (!"ACAO".equalsIgnoreCase(type) && !"FII".equalsIgnoreCase(type)) {
            throw br.com.investia.shared.domain.ApiException.business("Tipo deve ser ACAO ou FII");
        }
        return quoteClient.search(query, type);
    }

    @Operation(summary = "Consulta a cotação atual de uma ação ou FII pelo ticker")
    @GetMapping("/quote")
    public QuoteLookupResponse currentQuote(@RequestParam String ticker) {
        return quoteClient.quote(ticker);
    }

    @Operation(summary = "Registra cotação do dia")
    @PostMapping("/assets/{id}/quotes")
    @ResponseStatus(HttpStatus.CREATED)
    public ResponseEntity<Void> registerQuote(@PathVariable UUID id, @Valid @RequestBody QuoteRequest req) {
        service.registerQuote(SecurityUtils.currentUserId(), id, req);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @Operation(summary = "Histórico de cotações")
    @GetMapping("/assets/{id}/quotes")
    public List<QuoteView> quotes(@PathVariable UUID id,
                                  @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
                                  @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return service.quotes(SecurityUtils.currentUserId(), id, start, end).stream()
                .map(q -> new QuoteView(q.getDate(), q.getPrice(), q.getSource()))
                .toList();
    }

    public record QuoteView(LocalDate date, java.math.BigDecimal price, String source) {
    }
}
