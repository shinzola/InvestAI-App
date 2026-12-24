package br.com.investia.identity.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Completa a exportação LGPD com os registros que os módulos não detalham. */
@Component
@RequiredArgsConstructor
public class StoredRecordsContributor implements UserDataContributor {

    /** Nomes fixos: nunca vêm da requisição. */
    private static final Map<String, String> TABLES = tables();

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    @Override
    public String key() {
        return "registros";
    }

    @Override
    public List<Map<String, Object>> collect(UUID userId) {
        List<Map<String, Object>> result = new ArrayList<>();
        TABLES.forEach((table, label) -> {
            List<Map<String, Object>> rows = jdbc.queryForList(
                    "SELECT (to_jsonb(t) - 'user_id')::text FROM " + table + " t WHERE t.user_id = ?",
                    String.class, userId).stream().map(this::parse).toList();
            if (!rows.isEmpty()) {
                Map<String, Object> section = new LinkedHashMap<>();
                section.put("tipo", label);
                section.put("itens", rows);
                result.add(section);
            }
        });
        return result;
    }

    private Map<String, Object> parse(String json) {
        try {
            return mapper.readValue(json, new TypeReference<>() {
            });
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Registro ilegível na exportação", e);
        }
    }

    private static Map<String, String> tables() {
        Map<String, String> t = new LinkedHashMap<>();
        t.put("credit_cards", "cartoes");
        t.put("planned_expenses", "planejamento");
        t.put("recurring_rules", "recorrencias");
        t.put("transaction_attachments", "anexos");
        t.put("budgets", "orcamentos");
        t.put("budget_items", "itens de orcamento");
        t.put("goal_contributions", "aportes em metas");
        t.put("allocation_targets", "alvos de alocacao");
        t.put("tax_events", "eventos de imposto");
        t.put("chat_messages", "conversa com o assistente");
        t.put("ai_insights", "analises do assistente");
        t.put("ai_usage", "uso de IA");
        t.put("audit_logs", "registros de seguranca");
        t.put("access_logs", "registros de acesso");
        return t;
    }
}
