package br.com.investia.identity.api.dto;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

/** Senha nova: 8 caracteres ou mais, com letra e número, e fora da lista das mais usadas. */
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = StrongPassword.Validator.class)
public @interface StrongPassword {

    String message() default "A senha precisa de 8 caracteres ou mais, com letras e números, e não pode ser óbvia";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<StrongPassword, String> {

        /** O bcrypt ignora o que passa de 72 bytes. */
        private static final int MAX_BYTES = 72;

        private static final Set<String> COMMON = Set.of(
                "senha123", "senha1234", "senha12345", "senha123456", "minhasenha1", "mudar123", "trocar123",
                "password1", "password123", "passw0rd", "p4ssw0rd", "abc12345", "abcd1234", "abc123456",
                "a1b2c3d4", "1q2w3e4r", "1q2w3e4r5t", "q1w2e3r4", "qwerty123", "qwerty12", "qwer1234",
                "123456789a", "12345678a", "a12345678", "a123456789", "admin123", "admin1234", "teste123",
                "brasil123", "flamengo1", "corinthians1", "palmeiras1", "saopaulo1", "deus1234", "investia1",
                "investia123", "welcome1", "iloveyou1", "familia123", "jesus123");

        @Override
        public boolean isValid(String value, ConstraintValidatorContext context) {
            if (value == null) {
                return false;
            }
            return value.length() >= 8
                    && value.getBytes(StandardCharsets.UTF_8).length <= MAX_BYTES
                    && value.chars().anyMatch(Character::isLetter)
                    && value.chars().anyMatch(Character::isDigit)
                    && value.chars().distinct().count() >= 4
                    && !COMMON.contains(value.toLowerCase(Locale.ROOT));
        }
    }
}
