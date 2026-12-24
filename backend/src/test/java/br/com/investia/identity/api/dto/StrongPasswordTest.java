package br.com.investia.identity.api.dto;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StrongPasswordTest {

    private final StrongPassword.Validator validator = new StrongPassword.Validator();

    @ParameterizedTest
    @ValueSource(strings = {"", "curta1", "somenteletras", "1234567890", "Senha123", "aaaaaaa1", "PASSWORD1"})
    void recusa(String password) {
        assertFalse(validator.isValid(password, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {"girassol 47 azul", "Vila-pixel9", "çãoéíóú12"})
    void aceita(String password) {
        assertTrue(validator.isValid(password, null));
    }
}
