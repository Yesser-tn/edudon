package com.smartschool.donate.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.smartschool.donate.dto.LoginRequestDTO;
import com.smartschool.donate.dto.LoginResponseDTO;
import com.smartschool.donate.dto.ResetPasswordDTO;
import com.smartschool.donate.dto.VerifyEmailRequestDTO;
import com.smartschool.donate.model.PendingRegistration;
import com.smartschool.donate.model.Role;
import com.smartschool.donate.model.User;
import com.smartschool.donate.repository.PendingRegistrationRepository;
import com.smartschool.donate.repository.RoleRepository;
import com.smartschool.donate.repository.UserRepository;
import com.smartschool.donate.security.JwtService;
import com.smartschool.donate.security.RateLimiter;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private static final int CODE_VALIDITY_MINUTES = 10;
    private static final int RESEND_COOLDOWN_SECONDS = 60;
    private static final int MAX_CODE_ATTEMPTS = 3;
    private static final int RESET_VALIDITY_MINUTES = 15;

    private static final String INVALID_CREDENTIALS = "Email ou mot de passe invalide";


    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final PendingRegistrationRepository pendingRegistrationRepository;
    private final RoleRepository roleRepository;
    private final RateLimiter limiter;
    /** Compared against when the email is unknown, so the answer takes the same time. */
    private final String dummyHash;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       EmailService emailService, PendingRegistrationRepository pendingRegistrationRepository,
                       RoleRepository roleRepository, RateLimiter limiter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.pendingRegistrationRepository = pendingRegistrationRepository;
        this.roleRepository = roleRepository;
        this.limiter = limiter;
        this.dummyHash = passwordEncoder.encode(newSecret().substring(0, 32));
    }

    // ── Login ─────────────────────────────────────────────────────────────────

    public LoginResponseDTO login(LoginRequestDTO request) {
        if (request == null || request.getEmail() == null || request.getPassword() == null
            || request.getEmail().indexOf('\0') >= 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, INVALID_CREDENTIALS);
        }
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        // Blocking one visitor on one account: failing on purpose does not lock the real owner out.
        String pair = "login:" + email + "|" + RateLimiter.ip(), visitor = "login-ip:" + RateLimiter.ip(), account = "login-all:" + email;
        if (limiter.isBlocked(pair, 5) || limiter.isBlocked(visitor, 50) || limiter.isBlocked(account, 200)) {
            throw RateLimiter.tooMany();
        }
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        // Same work and same message whether the email exists or not, so accounts can't be enumerated.
        boolean matches = passwordEncoder.matches(request.getPassword(), user != null ? user.getPassword() : dummyHash);
        if (user == null || user.isDeleted() || !matches) {
            limiter.tryAcquire(pair, 5, Duration.ofMinutes(15));
            limiter.tryAcquire(visitor, 50, Duration.ofMinutes(10));
            limiter.tryAcquire(account, 200, Duration.ofHours(1));
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, INVALID_CREDENTIALS);
        }
        limiter.reset(pair);

        if (!user.isActif()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Votre compte a été bloqué. Contactez l'administrateur.");
        }
        if (!user.isVerified()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Veuillez vérifier votre email avant de vous connecter");
        }
        return new LoginResponseDTO(jwtService.generateToken(user));
    }

    // ── Email verification ────────────────────────────────────────────────────

    /** A new secret for the browser that signs up, and what is stored of it. */
    static String newSecret() {
        byte[] b = new byte[32];
        SECURE_RANDOM.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }

    private PendingRegistration pendingFor(String token) {
        if (token == null || token.isBlank()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscription introuvable");
        return pendingRegistrationRepository.findByTokenHash(sha256(token.trim()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inscription introuvable"));
    }

    public void sendVerificationCode(String token) {
        PendingRegistration pending = pendingFor(token);

        // Anti-spam: one code per minute, a few per hour and per mailbox.
        LocalDateTime expiry = pending.getVerificationCodeExpiry();
        if (expiry != null) {
            LocalDateTime issuedAt = expiry.minusMinutes(CODE_VALIDITY_MINUTES);
            if (LocalDateTime.now().isBefore(issuedAt.plusSeconds(RESEND_COOLDOWN_SECONDS))) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Veuillez patienter une minute avant de demander un nouveau code.");
            }
        }
        limiter.check("code:" + pending.getEmail(), 6, Duration.ofHours(1));

        String code = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        pending.setVerificationCode(code);
        pending.setVerificationCodeExpiry(LocalDateTime.now().plusMinutes(CODE_VALIDITY_MINUTES));
        pending.setVerificationAttempts(0);
        pendingRegistrationRepository.save(pending);

        emailService.sendVerificationCode(pending.getEmail(), code, pending.getLangue());
    }

    // Not one transaction: a wrong try must stay counted although the call ends with an error.
    public void verifyEmail(VerifyEmailRequestDTO request) {
        if (request == null || request.getCode() == null) {
            throw InputValidator.bad("Code manquant");
        }
        limiter.check("verify-ip:" + RateLimiter.ip(), 60, Duration.ofMinutes(10));
        PendingRegistration pending = pendingFor(request.getToken());
        if (pending.getVerificationCodeExpiry() == null
            || LocalDateTime.now().isAfter(pending.getVerificationCodeExpiry())) {
            throw InputValidator.bad("Code expiré. Demandez un nouveau code.");
        }
        if (pendingRegistrationRepository.countAttempt(pending.getId(), MAX_CODE_ATTEMPTS) == 0) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                "Trop de tentatives. Demandez un nouveau code.");
        }
        if (!constantTimeEquals(request.getCode().trim(), pending.getVerificationCode())) {
            int remaining = Math.max(0, MAX_CODE_ATTEMPTS - pending.getVerificationAttempts() - 1);
            throw InputValidator.bad("Code invalide. " + remaining + " tentative(s) restante(s)");
        }
        String email = pending.getEmail();
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            pendingRegistrationRepository.deleteByEmailIgnoreCase(email);
            throw InputValidator.bad("Ce compte existe déjà. Connectez-vous.");
        }

        Role role = roleRepository.findByNom("USER");
        User user = new User(pending.getNom(), pending.getPrenom(), email,
            pending.getPassword(), pending.getRegion(), role);
        user.setTelephone(pending.getTelephone());
        user.setDateNaissance(pending.getDateNaissance());
        user.setLangue(pending.getLangue());
        user.setActif(true);
        user.setVerified(true);
        userRepository.save(user);
        pendingRegistrationRepository.deleteByEmailIgnoreCase(email);
    }

    // ── Password reset ────────────────────────────────────────────────────────

    /**
     * Always succeeds from the caller's point of view, so the endpoint can't be used
     * to discover which emails have an account.
     */
    public void requestPasswordReset(String rawEmail) {
        String email = InputValidator.email(rawEmail);
        limiter.check("reset-ip:" + RateLimiter.ip(), 20, Duration.ofHours(1));
        // Silent: the answer is the same, but a mailbox never gets more than a few emails.
        if (!limiter.tryAcquire("reset:" + email, 3, Duration.ofHours(1))) return;
        userRepository.findByEmailIgnoreCase(email)
            .filter(u -> !u.isDeleted() && u.isActif())
            .ifPresent(user -> {
                String token = UUID.randomUUID().toString() + UUID.randomUUID();
                user.setResetToken(sha256(token)); // only the hash is stored
                user.setResetTokenExpiry(LocalDateTime.now().plusMinutes(RESET_VALIDITY_MINUTES));
                userRepository.save(user);
                emailService.sendPasswordResetLink(user.getEmail(), token, user.getLangue());
            });
    }

    public void resetPassword(ResetPasswordDTO request) {
        if (request == null || request.getToken() == null || request.getToken().isBlank()) {
            throw InputValidator.bad("Lien invalide");
        }
        limiter.check("reset-use-ip:" + RateLimiter.ip(), 30, Duration.ofHours(1));
        InputValidator.password(request.getNewPassword());

        User user = userRepository.findByResetToken(sha256(request.getToken().trim()))
            .orElseThrow(() -> InputValidator.bad("Lien invalide ou déjà utilisé"));
        if (user.getResetTokenExpiry() == null || LocalDateTime.now().isAfter(user.getResetTokenExpiry())) {
            throw InputValidator.bad("Lien expiré. Faites une nouvelle demande.");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        user.setResetToken(null);
        user.setResetTokenExpiry(null);
        InputValidator.notPersonal(request.getNewPassword(), user.getEmail(), user.getNom(), user.getPrenom());
        userRepository.save(user);
        userRepository.endSessions(user.getId());
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    static String sha256(String value) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
