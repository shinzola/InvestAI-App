package br.com.investia.billing.domain;

/** Recursos que dependem do plano contratado. */
public enum PlanFeature {

    PDF_REPORTS("Relatórios em PDF"),
    INVOICE_IMPORT("Leitura de faturas em PDF"),
    CLOUD_AI("Assistente com IA na nuvem"),
    UNLIMITED_ACCOUNTS("Contas ilimitadas"),
    UNLIMITED_GOALS("Metas ilimitadas");

    private final String label;

    PlanFeature(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }

    public boolean allowedIn(Plan plan) {
        return switch (this) {
            case PDF_REPORTS -> plan.pdfReports();
            case INVOICE_IMPORT -> plan.invoiceImport();
            case CLOUD_AI -> plan.hasCloudAi();
            case UNLIMITED_ACCOUNTS -> plan.maxAccounts() == 0;
            case UNLIMITED_GOALS -> plan.maxGoals() == 0;
        };
    }
}
