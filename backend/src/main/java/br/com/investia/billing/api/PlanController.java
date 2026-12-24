package br.com.investia.billing.api;

import br.com.investia.billing.application.PlanService;
import br.com.investia.identity.infrastructure.security.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Tag(name = "Plano", description = "Plano contratado, limites e consumo")
@RestController
@RequestMapping("/api/v1/plan")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
public class PlanController {

    private final PlanService plans;

    public record ChangePlanRequest(String plan, Integer months) {
    }

    @Operation(summary = "Plano atual, limites e consumo")
    @GetMapping
    public PlanService.PlanView current() {
        return plans.view(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Troca o plano do usuário (o Pro só com ativação manual liberada)")
    @PutMapping
    public PlanService.PlanView change(@RequestBody ChangePlanRequest req) {
        UUID userId = SecurityUtils.currentUserId();
        return plans.change(userId, req.plan(), req.months());
    }
}
