package com.smartschool.donate.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.smartschool.donate.dto.LoginRequestDTO;
import com.smartschool.donate.dto.LoginResponseDTO;
import com.smartschool.donate.dto.RequestPasswordResetDTO;
import com.smartschool.donate.dto.ResetPasswordDTO;
import com.smartschool.donate.dto.VerifyEmailRequestDTO;
import com.smartschool.donate.service.AuthService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public LoginResponseDTO login(@Valid @RequestBody LoginRequestDTO request) {
        return authService.login(request);
    }

    @PostMapping("/verifemail")
    public ResponseEntity<String> verifyEmail(@RequestBody VerifyEmailRequestDTO request) {
        authService.verifyEmail(request);
        return ResponseEntity.ok("Email vérifié avec succès");
    }

    @PostMapping("/send-verification-code")
    public ResponseEntity<String> sendVerificationCode(@RequestBody String body) {
        // JSON string: the secret received when signing up.
        authService.sendVerificationCode(body == null ? null : body.trim().replaceAll("^\"|\"$", ""));
        return ResponseEntity.ok("Code envoyé avec succès");
    }

    @PostMapping("/request-password-reset")
    public ResponseEntity<String> requestPasswordReset(@RequestBody RequestPasswordResetDTO request) {
        authService.requestPasswordReset(request.getEmail());
        return ResponseEntity.ok("Si un compte existe pour cet email, un lien de réinitialisation a été envoyé");
    }

    @PostMapping("/reset-password")
    public ResponseEntity<String> resetPassword(@RequestBody ResetPasswordDTO request) {
        authService.resetPassword(request);
        return ResponseEntity.ok("Mot de passe réinitialisé avec succès");
    }
}