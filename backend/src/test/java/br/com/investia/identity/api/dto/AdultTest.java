package br.com.investia.identity.api.dto;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AdultTest {

    private final LocalDate today = LocalDate.of(2026, 12, 24);

    @Test
    void valeAPartirDoDiaEmQueCompleta18() {
        assertTrue(Adult.Validator.isAdult(LocalDate.of(2008, 12, 24), today));
        assertFalse(Adult.Validator.isAdult(LocalDate.of(2008, 12, 25), today));
        assertFalse(Adult.Validator.isAdult(LocalDate.of(1890, 1, 1), today), "data impossível");
    }
}
