package br.com.investia.billing.domain;

/**
 * Planos comerciais e seus limites.
 *
 * Os limites ficam no domínio, não em configuração, para que a regra seja a
 * mesma em qualquer ambiente. Zero significa ilimitado.
 */
public enum Plan {

    FREE("Gratuito", 3, 3, 0, false, false),
    PRO("Pro", 0, 0, 300_000, true, true),
    PRO_ANNUAL("Pro anual", 0, 0, 300_000, true, true);

    private final String label;
    private final int maxAccounts;
    private final int maxGoals;
    private final long monthlyAiTokens;
    private final boolean pdfReports;
    private final boolean invoiceImport;

    Plan(String label, int maxAccounts, int maxGoals, long monthlyAiTokens,
         boolean pdfReports, boolean invoiceImport) {
        this.label = label;
        this.maxAccounts = maxAccounts;
        this.maxGoals = maxGoals;
        this.monthlyAiTokens = monthlyAiTokens;
        this.pdfReports = pdfReports;
        this.invoiceImport = invoiceImport;
    }

    public String label() {
        return label;
    }

    /** Máximo de contas; 0 = ilimitado. */
    public int maxAccounts() {
        return maxAccounts;
    }

    /** Máximo de metas; 0 = ilimitado. */
    public int maxGoals() {
        return maxGoals;
    }

    /** Cota mensal de tokens do assistente; 0 = sem IA na nuvem. */
    public long monthlyAiTokens() {
        return monthlyAiTokens;
    }

    public boolean pdfReports() {
        return pdfReports;
    }

    public boolean invoiceImport() {
        return invoiceImport;
    }

    /** Plano pago (Pro mensal ou anual). */
    public boolean isPaid() {
        return this != FREE;
    }

    /** IA na nuvem disponível neste plano. */
    public boolean hasCloudAi() {
        return monthlyAiTokens > 0;
    }

    public static Plan from(String raw) {
        if (raw == null || raw.isBlank()) {
            return FREE;
        }
        try {
            return valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return FREE;
        }
    }
}
