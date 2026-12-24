package br.com.investia.identity.api.dto;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.time.LocalDate;
import java.time.ZoneId;

/** Nascimento de quem já completou 18 anos. Nulo passa: a obrigatoriedade é de quem usa. */
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = Adult.Validator.class)
public @interface Adult {

    String message() default "É preciso ter 18 anos ou mais";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<Adult, LocalDate> {

        @Override
        public boolean isValid(LocalDate birth, ConstraintValidatorContext context) {
            return birth == null || isAdult(birth, LocalDate.now(ZoneId.of("America/Sao_Paulo")));
        }

        static boolean isAdult(LocalDate birth, LocalDate today) {
            return birth.getYear() >= 1900 && !birth.plusYears(18).isAfter(today);
        }
    }
}
