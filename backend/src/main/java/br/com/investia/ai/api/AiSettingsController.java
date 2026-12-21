package br.com.investia.ai.api;

import br.com.investia.ai.application.AiSettingsService;
import br.com.investia.ai.application.AiUsageService;
import br.com.investia.identity.infrastructure.security.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "Configuração de IA", description = "Provedor de LLM usado pelo assistente")
@RestController
@RequestMapping("/api/v1/ai/settings")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
public class AiSettingsController {

    private final AiSettingsService settings;
    private final AiUsageService usage;

    @Operation(summary = "Configuração atual (chave da plataforma, modelo escolhido)")
    @GetMapping
    public AiSettingsService.SettingsView get() {
        return settings.get(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Troca o modelo do assistente dentro do plano")
    @PutMapping
    public AiSettingsService.SettingsView save(@RequestBody AiSettingsService.SaveRequest req) {
        return settings.save(SecurityUtils.currentUserId(), req);
    }

    @Operation(summary = "Volta ao modelo padrão da plataforma")
    @DeleteMapping
    public Map<String, Object> clear() {
        settings.clear(SecurityUtils.currentUserId());
        return Map.of("status", "ok");
    }

    @Operation(summary = "Consumo de tokens do mês e cota do plano")
    @GetMapping("/usage")
    public AiUsageService.UsageView usage() {
        return usage.view(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Testa a conexão com o provedor")
    @PostMapping("/test")
    public AiSettingsService.TestResult test() {
        return settings.test(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Modelos disponíveis no provedor configurado")
    @GetMapping("/models")
    public AiSettingsService.ModelsView models() {
        return settings.models(SecurityUtils.currentUserId());
    }

    @Operation(summary = "Presets de provedores conhecidos")
    @GetMapping("/presets")
    public List<AiSettingsService.Preset> presets() {
        return settings.presets();
    }
}
