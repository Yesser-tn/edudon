package com.smartschool.donate.service;

import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * The 24 Tunisian governorates. Region fields are free text, so anything shown
 * publicly or used for matching goes through {@link #governorate(String)}: a value
 * that is not a known governorate (an address, a phone number…) is never echoed.
 */
public final class Regions {

    private static final Map<String, String> GOVERNORATES = new LinkedHashMap<>();
    static {
        for (String name : new String[] {
            "Tunis", "Ariana", "Ben Arous", "Manouba", "Nabeul", "Zaghouan", "Bizerte", "Béja",
            "Jendouba", "Le Kef", "Siliana", "Sousse", "Monastir", "Mahdia", "Sfax", "Kairouan",
            "Kasserine", "Sidi Bouzid", "Gabès", "Médenine", "Tataouine", "Gafsa", "Tozeur", "Kébili"
        }) {
            GOVERNORATES.put(key(name), name);
        }
        GOVERNORATES.put("kef", "Le Kef");
    }

    private Regions() {}

    /** The governorate named in a free-text region, in its display spelling. */
    public static Optional<String> governorate(String region) {
        if (region == null || region.isBlank()) return Optional.empty();
        String k = key(region);
        String exact = GOVERNORATES.get(k);
        if (exact != null) return Optional.of(exact);
        // "Sfax ville", "Tunis - Bardo"… : accept a governorate as the first word(s).
        for (Map.Entry<String, String> e : GOVERNORATES.entrySet()) {
            if (k.startsWith(e.getKey() + " ")) return Optional.of(e.getValue());
        }
        return Optional.empty();
    }

    /** True when both regions point at the same governorate. */
    public static boolean sameGovernorate(String a, String b) {
        Optional<String> ga = governorate(a);
        return ga.isPresent() && ga.equals(governorate(b));
    }

    private static String key(String s) {
        String n = Normalizer.normalize(s.trim(), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return n.toLowerCase(Locale.ROOT).replaceAll("[^a-z]+", " ").trim();
    }
}
