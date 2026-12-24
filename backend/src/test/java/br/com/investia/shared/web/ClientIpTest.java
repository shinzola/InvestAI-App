package br.com.investia.shared.web;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ClientIpTest {

    private static String ip(String remote, String realIp, String forwarded) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr(remote);
        if (realIp != null) request.addHeader("X-Real-IP", realIp);
        if (forwarded != null) request.addHeader("X-Forwarded-For", forwarded);
        return ClientIp.of(request);
    }

    @Test
    void ignoraIpInventadoPeloCliente() {
        assertEquals("203.0.113.9", ip("203.0.113.9", "1.1.1.1", "2.2.2.2"), "conexão direta da internet");
        assertEquals("172.18.0.5", ip("172.18.0.5", null, "2.2.2.2"), "X-Forwarded-For não conta");
        assertEquals("172.18.0.5", ip("172.18.0.5", "a\nb", null), "valor malformado");
    }

    @Test
    void usaOIpInformadoPeloNginxDaRedeInterna() {
        assertEquals("203.0.113.9", ip("172.18.0.5", "203.0.113.9", null));
    }
}
