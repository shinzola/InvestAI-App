package br.com.investia.shared.api;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.deser.std.StringDeserializer;
import org.springframework.boot.jackson.JsonComponent;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;

/** Barreiras aplicadas a todo JSON recebido, antes das validações de cada campo. */
@JsonComponent
public class SafeJson {

    /**
     * Um número como 1e999999999 cabe em poucos bytes, mas esgota a memória ao ser
     * arredondado. Aceita até 12 dígitos inteiros, o que o banco consegue guardar.
     */
    public static class Decimal extends JsonDeserializer<BigDecimal> {

        private static final int MAX_LENGTH = 40;
        private static final int MAX_INTEGER_DIGITS = 12;
        private static final int MAX_SCALE = 10;

        @Override
        public BigDecimal deserialize(JsonParser p, DeserializationContext ctx) throws IOException {
            String text = p.currentToken() == JsonToken.VALUE_STRING || p.currentToken().isNumeric()
                    ? p.getText().trim() : null;
            if (text == null || text.length() > MAX_LENGTH) {
                return (BigDecimal) ctx.handleUnexpectedToken(BigDecimal.class, p);
            }
            if (text.isEmpty()) {
                return null;
            }
            BigDecimal value;
            try {
                value = new BigDecimal(text);
            } catch (NumberFormatException e) {
                return (BigDecimal) ctx.handleWeirdStringValue(BigDecimal.class, text, "número inválido");
            }
            long integerDigits = (long) value.precision() - value.scale();
            if (integerDigits > MAX_INTEGER_DIGITS || value.scale() > MAX_LENGTH) {
                return (BigDecimal) ctx.handleWeirdStringValue(BigDecimal.class, text, "número fora do limite");
            }
            return value.scale() > MAX_SCALE ? value.setScale(MAX_SCALE, RoundingMode.HALF_UP) : value;
        }
    }

    /** Remove caracteres de controle: quebram o banco (\u0000) e permitem forjar linhas de log. */
    public static class Text extends JsonDeserializer<String> {

        @Override
        public String deserialize(JsonParser p, DeserializationContext ctx) throws IOException {
            String value = StringDeserializer.instance.deserialize(p, ctx);
            return value == null ? null : value.replaceAll("[\\p{Cntrl}&&[^\\n\\r\\t]]", "");
        }
    }
}
