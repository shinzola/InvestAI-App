package br.com.investia.ai.application;

import br.com.investia.ai.infrastructure.jpa.AiSettingsJpaRepository;
import br.com.investia.shared.domain.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Resolve a configuração de LLM usada pelo assistente.
 *
 * A chave do provedor é da plataforma (variável de ambiente) e atende todos
 * os clientes: o usuário não informa chave própria. O que ele pode escolher
 * é o modelo, dentro da lista permitida pelo operador. O consumo de cada
 * usuário é medido por {@link AiUsageService}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiSettingsService {

    private final AiSettingsJpaRepository repository;
    private final LlmClient llm;
    private final AiUsageService usage;

    @Value("${app.ai.api-key:}")
    private String platformApiKey;

    @Value("${app.ai.base-url:https://api.deepseek.com/v1}")
    private String platformBaseUrl;

    @Value("${app.ai.model:deepseek-flash}")
    private String platformModel;

    /** Modelos que o cliente pode escolher. Vazio = todos os do provedor. */
    @Value("${app.ai.allowed-models:deepseek-flash,deepseek-pro}")
    private String allowedModelsCsv;

    public record SettingsView(String baseUrl, String model, boolean configured,
                               String source, List<String> models, AiUsageService.UsageView usage) {
    }

    public record SaveRequest(String model) {
    }

    public record TestResult(boolean ok, String message, String sample) {
    }

    public record Preset(String id, String label, String baseUrl, String model, String hint) {
    }

    public record ModelsView(String baseUrl, String model, List<String> models, boolean discovered) {
    }

    private static final List<Preset> PRESETS = List.of(
            new Preset("deepseek", "DeepSeek",
                    "https://api.deepseek.com/v1", "deepseek-flash",
                    "Provedor da plataforma. Modelo mais barato: US$ 0,15/1M de entrada"));

    /** Configuração efetiva: chave da plataforma + modelo escolhido pelo usuário. */
    @Transactional(readOnly = true)
    public LlmConfig resolve(UUID userId) {
        String model = repository.findById(userId)
                .map(s -> s.getModel())
                .filter(m -> m != null && !m.isBlank())
                .orElse(platformModel);
        return new LlmConfig(platformBaseUrl, model, platformApiKey);
    }

    @Transactional(readOnly = true)
    public SettingsView get(UUID userId) {
        LlmConfig cfg = resolve(userId);
        return new SettingsView(cfg.normalizedBaseUrl(), cfg.safeModel(),
                cfg.usable(), "platform", allowedModels(), usage.view(userId));
    }

    /** Troca apenas o modelo; a chave continua sendo a da plataforma. */
    @Transactional
    public SettingsView save(UUID userId, SaveRequest req) {
        String model = req == null || req.model() == null || req.model().isBlank()
                ? platformModel
                : req.model().trim();
        if (!allowedModels().isEmpty() && !allowedModels().contains(model)) {
            throw ApiException.business("Modelo não disponível neste plano: " + model);
        }
        repository.save(br.com.investia.ai.domain.AiSettings.builder()
                .userId(userId)
                .baseUrl(platformBaseUrl)
                .model(model)
                .apiKey("")
                .build());
        return get(userId);
    }

    /** Volta ao modelo padrão da plataforma. */
    @Transactional
    public void clear(UUID userId) {
        repository.deleteById(userId);
    }

    /** Faz uma chamada mínima para validar chave, URL e modelo. */
    @Transactional(readOnly = true)
    public TestResult test(UUID userId) {
        LlmConfig cfg = resolve(userId);
        if (!llm.enabled(cfg)) {
            return new TestResult(false, "A plataforma não tem chave de IA configurada.", null);
        }
        try {
            LlmClient.Completion c = llm.chat(cfg,
                    List.of(LlmClient.Message.system("Responda em uma frase curta, em português."),
                            LlmClient.Message.user("Diga apenas: conexão ok")),
                    List.of());
            usage.record(userId, cfg.safeModel(), c == null ? null : c.usage());
            if (c == null || c.content() == null || c.content().isBlank()) {
                return new TestResult(false, "O provedor respondeu vazio.", null);
            }
            return new TestResult(true, "Conexão com " + cfg.safeModel() + " funcionando.", c.content());
        } catch (RuntimeException e) {
            log.warn("Teste de LLM falhou: {}", e.getMessage());
            return new TestResult(false, "Falha ao chamar o provedor: " + e.getMessage(), null);
        }
    }

    public List<Preset> presets() {
        return PRESETS;
    }

    /** Modelos que o usuário pode escolher neste plano. */
    public List<String> allowedModels() {
        if (allowedModelsCsv == null || allowedModelsCsv.isBlank()) {
            return List.of();
        }
        return java.util.Arrays.stream(allowedModelsCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    /** Modelos disponíveis: a lista permitida ou, se vazia, o que o provedor expõe. */
    @Transactional(readOnly = true)
    public ModelsView models(UUID userId) {
        LlmConfig cfg = resolve(userId);
        List<String> allowed = allowedModels();
        if (!allowed.isEmpty()) {
            return new ModelsView(cfg.normalizedBaseUrl(), cfg.safeModel(), allowed, true);
        }
        List<String> found = llm.models(cfg);
        return new ModelsView(cfg.normalizedBaseUrl(), cfg.safeModel(), found, !found.isEmpty());
    }
}
