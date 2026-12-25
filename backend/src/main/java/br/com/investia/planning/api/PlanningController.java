package br.com.investia.planning.api;

import br.com.investia.identity.infrastructure.security.SecurityUtils;
import br.com.investia.planning.api.dto.PlanningDtos.*;
import br.com.investia.planning.application.PlanningService;
import br.com.investia.planning.application.SavingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Tag(name = "Planejamento", description = "Gastos fixos e individuais do mês, por data")
@RestController
@RequestMapping("/api/v1/planning")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
public class PlanningController {

    private final PlanningService planning;
    private final SavingsService savings;

    @Operation(summary = "Lista os gastos planejados do mês, ordenados por data")
    @GetMapping
    public List<PlannedExpenseResponse> list(@RequestParam int year, @RequestParam int month) {
        return planning.list(SecurityUtils.currentUserId(), year, month);
    }

    @Operation(summary = "Totais do mês e saldo total após todo o planejamento")
    @GetMapping("/summary")
    public PlanningSummary summary(@RequestParam int year, @RequestParam int month) {
        return planning.summary(SecurityUtils.currentUserId(), year, month);
    }

    @Operation(summary = "Gastos planejados entre duas datas (até 12 meses)")
    @GetMapping("/period")
    public List<PlannedExpenseResponse> period(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return planning.period(SecurityUtils.currentUserId(), start, end);
    }

    @Operation(summary = "Entradas, gastos e saldo total dos últimos meses, terminando no mês informado")
    @GetMapping("/monthly")
    public List<MonthPoint> monthly(@RequestParam int year, @RequestParam int month,
                                    @RequestParam(defaultValue = "6") int months) {
        return planning.monthly(SecurityUtils.currentUserId(), year, month, months);
    }

    @Operation(summary = "Dicas de economia calculadas sobre o planejamento do mês")
    @GetMapping("/savings")
    public SavingsPlan savings(@RequestParam int year, @RequestParam int month) {
        return savings.plan(SecurityUtils.currentUserId(), year, month);
    }

    @Operation(summary = "Planeja um gasto; gasto fixo pode gerar de 1 a 12 meses")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public List<PlannedExpenseResponse> create(@Valid @RequestBody PlannedExpenseRequest req) {
        return planning.create(SecurityUtils.currentUserId(), req);
    }

    @Operation(summary = "Atualiza um gasto planejado")
    @PutMapping("/{id}")
    public PlannedExpenseResponse update(@PathVariable UUID id,
                                         @Valid @RequestBody PlannedExpenseRequest req) {
        return planning.update(SecurityUtils.currentUserId(), id, req);
    }

    @Operation(summary = "Marca como pago ou volta para previsto")
    @PatchMapping("/{id}/paid")
    public PlannedExpenseResponse togglePaid(@PathVariable UUID id) {
        return planning.togglePaid(SecurityUtils.currentUserId(), id);
    }

    @Operation(summary = "Remove um gasto planejado")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        planning.delete(SecurityUtils.currentUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
