package br.com.investia.identity.domain;

/**
 * Modo de uso escolhido pelo usuário.
 *
 * BASIC: quer apenas manter o controle dos gastos.
 * ADVANCED: quer dividir os gastos e investir as sobras.
 */
public enum ExperienceLevel {

    BASIC("Controle de gastos"),
    ADVANCED("Gastos e investimentos");

    private final String label;

    ExperienceLevel(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }

    public boolean isAdvanced() {
        return this == ADVANCED;
    }

    public static ExperienceLevel from(String raw) {
        if (raw == null || raw.isBlank()) {
            return BASIC;
        }
        try {
            return valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return BASIC;
        }
    }
}
