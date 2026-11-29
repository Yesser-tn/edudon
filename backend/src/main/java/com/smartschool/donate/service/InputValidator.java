package com.smartschool.donate.service;

import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Small shared checks that return clear French 400 messages to the frontend. */
public final class InputValidator {

    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    public static final int PASSWORD_MIN = 8;
    private static final int PASSWORD_MAX = 72; // BCrypt ignores anything beyond 72 bytes

    private InputValidator() {}

    /** Trims, lower-cases and checks an email address. */
    public static String email(String email) {
        if (email == null || email.isBlank()) {
            throw bad("L'email est obligatoire");
        }
        String e = email.trim().toLowerCase(Locale.ROOT);
        if (e.length() > 254 || !e.equals(clean(e)) || !EMAIL.matcher(e).matches()) {
            throw bad("L'email n'est pas valide");
        }
        return e;
    }

    /** Requires 8–72 chars with at least one letter and one digit. */
    public static void password(String password) {
        if (password == null || password.length() < PASSWORD_MIN) {
            throw bad("Le mot de passe doit contenir au moins " + PASSWORD_MIN + " caractères");
        }
        if (password.length() > PASSWORD_MAX) {
            throw bad("Le mot de passe est trop long (max " + PASSWORD_MAX + " caractères)");
        }
        if (!password.matches(".*[A-Za-z].*") || !password.matches(".*\\d.*")) {
            throw bad("Le mot de passe doit contenir au moins une lettre et un chiffre");
        }
        notCommon(password);
    }

    /** Required trimmed text with a maximum length. */
    public static String required(String value, String label, int max) {
        if (value == null || value.isBlank()) {
            throw bad(label + " est obligatoire");
        }
        return optional(value, label, max);
    }

    /** Optional trimmed text with a maximum length (null stays null). */
    public static String optional(String value, String label, int max) {
        if (value == null) return null;
        String v = clean(value).trim();
        if (v.length() > max) {
            throw bad(label + " est trop long (max " + max + " caractères)");
        }
        return v;
    }

    /** Removes invisible control characters (they crash the database or disguise a text), keeps new lines. */
    public static String clean(String value) {
        return value == null ? null : value.replaceAll("[\\p{Cntrl}&&[^\\n\\r\\t]]|[\\u202A-\\u202E\\u2066-\\u2069\\uFEFF]", "");
    }

    /** A name fits on one line. */
    public static String oneLine(String value) {
        return value == null ? null : clean(value).replaceAll("\\s+", " ").trim();
    }

    private static final java.util.Set<String> COMMON = java.util.Set.of("password", "passw0rd", "azerty", "azertyuiop", "qwerty", "qwertyuiop",
        "motdepasse", "mdp", "admin", "administrator", "welcome", "bienvenue", "bonjour", "salut", "tunisie", "tunisia", "tunis", "edudon", "smartschool",
        "iloveyou", "jetaime", "abc", "abcd", "abcdef", "abcdefgh", "test", "user", "ecole", "school", "soleil", "football", "esperance", "letmein", "marhba", "ahmed", "mohamed", "a", "aa", "aaa");

    private static void notCommon(String password) {
        String base = password.toLowerCase(Locale.ROOT).replaceAll("^[^a-z]+|[^a-z]+$", "");
        boolean sequence = password.toLowerCase(Locale.ROOT).matches(".*(12345678|87654321|01234567).*");
        if (COMMON.contains(base) || sequence || password.chars().distinct().count() < 5) {
            throw bad("Ce mot de passe est trop facile à deviner. Choisissez-en un autre.");
        }
    }

    /** The password must not be the person's own name or email with a number behind it. */
    public static void notPersonal(String password, String email, String... names) {
        String p = password.toLowerCase(Locale.ROOT).replaceAll("^[^\\p{L}]+|[^\\p{L}]+$", "");
        boolean personal = !p.isEmpty() && email != null && p.equals(email.split("@")[0].toLowerCase(Locale.ROOT).replaceAll("^[^\\p{L}]+|[^\\p{L}]+$", ""));
        for (String n : names) personal |= n != null && n.length() > 2 && p.equals(n.toLowerCase(Locale.ROOT).trim());
        if (personal) throw bad("Ce mot de passe est trop facile à deviner. Choisissez-en un autre.");
    }

    public static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
