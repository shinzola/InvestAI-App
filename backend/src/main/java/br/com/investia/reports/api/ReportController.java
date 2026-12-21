package br.com.investia.reports.api;

import br.com.investia.identity.infrastructure.security.SecurityUtils;
import br.com.investia.reports.application.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

@Tag(name = "Relatórios", description = "Exportação de gastos em CSV e PDF")
@RestController
@RequestMapping("/api/v1/reports")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
public class ReportController {

    private final ReportService reports;
    private final br.com.investia.billing.application.PlanService plans;

    @Operation(summary = "Relatório de gastos do mês em CSV ou PDF")
    @GetMapping("/expenses")
    public ResponseEntity<byte[]> expenses(@RequestParam int year,
                                           @RequestParam int month,
                                           @RequestParam(defaultValue = "csv") String format) {
        var userId = SecurityUtils.currentUserId();
        String stamp = "%04d-%02d".formatted(year, month);
        if ("pdf".equalsIgnoreCase(format)) {
            plans.require(userId, br.com.investia.billing.domain.PlanFeature.PDF_REPORTS);
            byte[] body = reports.expensesPdf(userId, year, month);
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            ContentDisposition.attachment()
                                    .filename("gastos-" + stamp + ".pdf", StandardCharsets.UTF_8)
                                    .build().toString())
                    .body(body);
        }
        byte[] body = reports.expensesCsv(userId, year, month);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("gastos-" + stamp + ".csv", StandardCharsets.UTF_8)
                                .build().toString())
                .body(body);
    }
}
