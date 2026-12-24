package br.com.investia.shared.web;

import jakarta.servlet.http.HttpServletRequest;

import java.net.InetAddress;
import java.net.UnknownHostException;

/**
 * IP de quem fez a requisição.
 *
 * X-Forwarded-For chega do cliente e pode ser inventado, o que burlaria o limite
 * de tentativas. Só vale o X-Real-IP, que o nginx sempre sobrescreve, e apenas
 * quando a conexão vem da rede interna.
 */
public final class ClientIp {

    private ClientIp() {
    }

    /** IP e porta de origem. Atrás de CGNAT, só o par identifica o assinante. */
    public record Address(String ip, Integer port) {
    }

    public static Address address(HttpServletRequest request) {
        String ip = of(request);
        if (ip.equals(request.getRemoteAddr())) {
            return new Address(ip, request.getRemotePort());
        }
        String port = request.getHeader("X-Real-Port");
        return new Address(ip, port != null && port.matches("[1-9][0-9]{0,4}") ? Integer.valueOf(port) : null);
    }

    public static String of(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        String real = request.getHeader("X-Real-IP");
        if (real != null && real.matches("[0-9a-fA-F.:]{2,45}") && isInternal(remote)) {
            return real;
        }
        return remote;
    }

    private static boolean isInternal(String ip) {
        try {
            // endereço literal: não faz consulta de DNS
            InetAddress address = InetAddress.getByName(ip);
            return address.isLoopbackAddress() || address.isSiteLocalAddress();
        } catch (UnknownHostException e) {
            return false;
        }
    }
}
