package br.com.investia.ai.application;

/** Configuração efetiva de um provedor de LLM compatível com OpenAI. */
public record LlmConfig(String baseUrl, String model, String apiKey) {

    public boolean usable() {
        return apiKey != null && !apiKey.isBlank();
    }

    /** Cópia com o modelo trocado, preservando URL e chave. */
    public LlmConfig withModel(String otherModel) {
        return new LlmConfig(baseUrl, otherModel, apiKey);
    }

    public String safeBaseUrl() {
        return baseUrl == null || baseUrl.isBlank() ? "https://api.deepseek.com/v1" : baseUrl.trim();
    }

    /**
     * Base URL pronta para uso: sem barra final e com o segmento de versão.
     * Aceita a URL informada sem o /v1 (ex.: https://api.deepseek.com),
     * que de outra forma faria o POST cair em 404.
     */
    public String normalizedBaseUrl() {
        String url = safeBaseUrl();
        while (url.endsWith("/")) {
            url = url.substring(0, url.length() - 1);
        }
        if (url.matches(".*/v\\d+[a-z]*(/.*)?$")) {
            return url;
        }
        return url + "/v1";
    }

    public String safeModel() {
        return model == null || model.isBlank() ? "deepseek-flash" : model.trim();
    }
}
