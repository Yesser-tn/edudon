package com.smartschool.donate.service;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.context.i18n.LocaleContextHolder;

/**
 * The code and the database speak French; this words a text in Arabic when the reader
 * chose it. Texts are recognised by their French sentence (resources/i18n/ar.tsv), so
 * notifications stored long ago are translated too. Unknown texts stay as they are.
 */
public final class Traductions {

    public static final String FR = "fr";
    public static final String AR = "ar";

    private record Modele(Pattern fr, String ar, int poids) {}

    private static final Map<String, String> EXACT = new HashMap<>();
    private static final List<Modele> MODELES = new ArrayList<>();
    private static final Pattern TROU = Pattern.compile("\\{(\\d)}");
    private static final Pattern LATIN = Pattern.compile("[A-Za-zÀ-ÿ]");

    static {
        try (InputStream in = Traductions.class.getResourceAsStream("/i18n/ar.tsv");
             BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            for (String line; (line = r.readLine()) != null; ) {
                if (line.isBlank() || line.startsWith("#")) continue;
                String[] p = line.split("\t", 2);
                if (TROU.matcher(p[0]).find()) MODELES.add(modele(p[0], p[1]));
                else EXACT.put(p[0], p[1]);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        MODELES.sort(Comparator.comparingInt(Modele::poids).reversed());   // most precise sentence first
    }

    private Traductions() {}

    /** Any language we do not speak falls back to French. */
    public static String langue(String code) {
        return AR.equals(code) ? AR : FR;
    }

    /** Language of the current request (Accept-Language, sent by the app). */
    public static String courante() {
        return langue(LocaleContextHolder.getLocale().getLanguage());
    }

    public static String pour(Locale locale, String texte) {
        return dans(langue(locale == null ? FR : locale.getLanguage()), texte);
    }

    public static String dans(String langue, String texte) {
        if (texte == null || !AR.equals(langue)) return texte;
        String exact = EXACT.get(texte);
        if (exact != null) return exact;
        for (Modele m : MODELES) {
            Matcher match = m.fr.matcher(texte);
            if (!match.matches()) continue;
            return TROU.matcher(m.ar).replaceAll(t -> {
                String valeur = match.group(Integer.parseInt(t.group(1)) + 1);
                valeur = EXACT.getOrDefault(valeur, valeur);
                // Isolate Latin names so they don't drag the Arabic punctuation around.
                return Matcher.quoteReplacement(LATIN.matcher(valeur).find() ? "⁨" + valeur + "⁩" : valeur);
            });
        }
        return texte;
    }

    private static Modele modele(String fr, String ar) {
        StringBuilder regex = new StringBuilder();
        Matcher m = TROU.matcher(fr);
        int pos = 0, poids = 0;
        while (m.find()) {
            regex.append(Pattern.quote(fr.substring(pos, m.start()))).append("(.*?)");
            poids += m.start() - pos;
            pos = m.end();
        }
        regex.append(Pattern.quote(fr.substring(pos)));
        return new Modele(Pattern.compile(regex.toString(), Pattern.DOTALL), ar, poids + fr.length() - pos);
    }
}
