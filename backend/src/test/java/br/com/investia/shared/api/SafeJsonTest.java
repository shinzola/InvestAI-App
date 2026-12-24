package br.com.investia.shared.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.module.SimpleModule;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SafeJsonTest {

    record Body(BigDecimal amount, String text) {
    }

    private final ObjectMapper mapper = new ObjectMapper().registerModule(new SimpleModule()
            .addDeserializer(BigDecimal.class, new SafeJson.Decimal())
            .addDeserializer(String.class, new SafeJson.Text()));

    @ParameterizedTest
    @ValueSource(strings = {"1e999999999", "\"1e999999999\"", "1e-999999999", "9999999999999", "\"abc\"", "true"})
    void recusaNumeroForaDoLimite(String number) {
        assertThrows(JsonProcessingException.class, () -> mapper.readValue("{\"amount\":" + number + "}", Body.class));
    }

    @Test
    void aceitaValoresComuns() throws Exception {
        assertEquals(new BigDecimal("0.095"), mapper.readValue("{\"amount\":0.095}", Body.class).amount());
        assertEquals(new BigDecimal("1500.50"), mapper.readValue("{\"amount\":\"1500.50\"}", Body.class).amount());
    }

    @Test
    void removeCaracteresDeControle() throws Exception {
        assertEquals("linha\nok", mapper.readValue("{\"text\":\"li\\u0000nha\\n\\u001bok\"}", Body.class).text());
    }
}
