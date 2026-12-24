package br.com.investia.identity.api.dto;

import jakarta.validation.constraints.*;

import java.time.LocalDate;

/** DTOs do módulo identity. */
public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @Email @NotBlank @Size(max = 255) String email,
            @NotNull @StrongPassword String password,
            @NotBlank @Size(max = 255) String fullName,
            @NotNull @AssertTrue(message = "É necessário aceitar os termos de uso e a política de privacidade")
            Boolean acceptTerms,
            @Pattern(regexp = "[0-9+() .-]{0,32}", message = "Telefone inválido") String phone,
            @Past LocalDate birthDate,
            @Pattern(regexp = "[A-Za-z]{2}", message = "País inválido") String country,
            Boolean marketingOptIn,
            @Pattern(regexp = "CONSERVADOR|MODERADO|ARROJADO") String investorProfile,
            @Pattern(regexp = "BASIC|ADVANCED") String experienceLevel,
            @Min(0) java.math.BigDecimal desiredMonthlyIncome) {
    }

    public record LoginRequest(
            @Email @NotBlank @Size(max = 255) String email,
            @NotBlank @Size(max = 200) String password) {
    }

    public record RefreshRequest(@NotBlank @Size(max = 200) String refreshToken) {
    }

    public record ForgotPasswordRequest(@Email @NotBlank @Size(max = 255) String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank @Size(max = 200) String token,
            @NotNull @StrongPassword String newPassword) {
    }

    public record TokenResponse(String accessToken, String refreshToken, long expiresInMinutes) {
    }

    public record ProfileResponse(
            String email,
            String fullName,
            String investorProfile,
            String experienceLevel,
            String plan,
            String baseCurrency,
            String timezone,
            java.math.BigDecimal desiredMonthlyIncome,
            String phone,
            LocalDate birthDate,
            String country,
            boolean marketingOptIn) {
    }

    public record UpdateProfileRequest(
            @Pattern(regexp = "CONSERVADOR|MODERADO|ARROJADO") String investorProfile,
            @Pattern(regexp = "BASIC|ADVANCED") String experienceLevel,
            @Size(max = 60) String timezone,
            @Min(0) java.math.BigDecimal desiredMonthlyIncome) {
    }

    public record ChangePasswordRequest(
            @NotBlank @Size(max = 200) String currentPassword,
            @NotNull @StrongPassword String newPassword) {
    }

    /** Excluir a conta não tem volta: exige a senha, não só uma sessão aberta. */
    public record DeleteAccountRequest(@NotBlank @Size(max = 200) String password) {
    }
}
