package com.smartschool.donate.security;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.SecureRandom;
import java.util.Date;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.smartschool.donate.model.User;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    /** SHA-256 of secrets that were once in the repository: anyone who read it could forge sessions. */
    private static final java.util.Set<String> LEAKED = java.util.Set.of(
        "3354cfcf65c7b2e6840ea6f880aede239750cb1d063950c4e8fd9fbf9ec73a32",
        "b61c2103f4e6398a1550fcbf5546bcafe19602bb11b3185b7c7ec77cf444ff91",
        "b3cf5152a10b7a596ff461bfb6e04203341d08239fc80a56ce135f187ef29e6e");

    @Value("${jwt.secret:}")
    private String secret;

    @Value("${jwt.expiration:86400000}")
    private long expiration;

    private Key key;

    @PostConstruct
    void init() {
        if (secret == null || secret.isBlank() || LEAKED.contains(sha256(secret.trim()))
            || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            byte[] random = new byte[64];
            new SecureRandom().nextBytes(random);
            key = Keys.hmacShaKeyFor(random);
            log.warn("JWT_SECRET is missing, too short or publicly known. A random secret was generated: "
                + "logins will not survive a restart. Set JWT_SECRET (at least 32 random characters) in production.");
        } else {
            key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static String sha256(String value) {
        try {
            return java.util.HexFormat.of().formatHex(
                java.security.MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public String generateToken(User user) {
        return Jwts.builder()
            .setSubject(user.getEmail())
            .claim("v", user.getTokenVersion())
            .claim("role", user.getRole().getNom())
            .claim("nom", user.getNom())
            .claim("prenom", user.getPrenom())
            .setIssuedAt(new Date())
            .setExpiration(new Date(System.currentTimeMillis() + expiration))
            .signWith(key, SignatureAlgorithm.HS256)
            .compact();
    }

    /** Parses and verifies signature + expiry; throws if the token is invalid. */
    private Claims parse(String token) {
        return Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token).getBody();
    }

    public String extractEmail(String token) {
        return parse(token).getSubject();
    }

    public boolean isTokenValid(String token, User user) {
        Claims claims = parse(token);
        // Sessions opened before versions existed count as version 0.
        Integer version = claims.get("v", Integer.class);
        return user.getEmail().equals(claims.getSubject())
            && (version == null ? 0 : version) == user.getTokenVersion()
            && claims.getExpiration() != null
            && claims.getExpiration().after(new Date());
    }
}
