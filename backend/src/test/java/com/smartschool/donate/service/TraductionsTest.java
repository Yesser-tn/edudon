package com.smartschool.donate.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

/** No database needed: reads the source code and checks that every text shown to members exists in Arabic. */
class TraductionsTest {

    private static final Pattern APPELS = Pattern.compile(
        "(?<![\\w])(?:bad|badRequest|ResponseStatusException|notificationService\\.create|sendNotification|required|optional)\\s*\\(");

    @Test
    void everyTextOfTheCodeHasAnArabicVersion() throws IOException {
        List<String> missing = new ArrayList<>();
        int found = 0;
        try (Stream<Path> files = Files.walk(Path.of("src/main/java"))) {
            for (Path f : files.filter(p -> p.toString().endsWith(".java")).toList()) {
                String src = Files.readString(f).replace("\r\n", "\n");
                Matcher m = APPELS.matcher(src);
                while (m.find()) {
                    for (String texte : textes(src, m.end())) {
                        found++;
                        if (texte.equals(Traductions.dans("ar", texte))) missing.add(f.getFileName() + ": " + texte);
                    }
                }
            }
        }
        assertTrue(found > 100, "the scan found only " + found + " texts");
        assertTrue(missing.isEmpty(), "Add to i18n/ar.tsv:\n" + String.join("\n", missing));
    }

    @Test
    void fillsTheVariableParts() {
        assertEquals("طلب جديد من ⁨Ali B⁩ على «⁨Sac⁩». أجب عنه من «الطلبات الواردة».",
            Traductions.dans("ar", "Nouvelle demande de Ali B pour « Sac ». Vous pouvez lui répondre depuis « Demandes reçues »."));
        assertEquals("الاسم: خانة إجبارية", Traductions.dans("ar", "Le nom est obligatoire"));
    }

    @Test
    void namesWithRegexCharactersAreSafe() {
        String fr = "Votre demande pour « a$1 (b) \\ {0} » n'a pas pu être retenue. D'autres articles vous attendent peut-être dans « Trouver un article ».";
        assertTrue(Traductions.dans("ar", fr).contains("a$1 (b) \\ {0}"));
    }

    @Test
    void frenchAndUnknownTextsAreUntouched() {
        assertEquals("Accès refusé", Traductions.dans("fr", "Accès refusé"));
        assertEquals("Bonjour à tous", Traductions.dans("ar", "Bonjour à tous"));
        assertEquals("fr", Traductions.langue("en"));
        assertEquals(null, Traductions.dans("ar", null));
    }

    /** The texts passed to a call, variable parts replaced by "X". */
    private static List<String> textes(String src, int i) {
        List<String> out = new ArrayList<>();
        StringBuilder texte = new StringBuilder();
        boolean literal = false, variable = false;
        int depth = 1;
        for (; i < src.length() && depth > 0; i++) {
            char c = src.charAt(i);
            if (c == '"') {
                int end = i + 1;
                while (src.charAt(end) != '"') end += src.charAt(end) == '\\' ? 2 : 1;
                texte.append(src, i + 1, end);
                literal = true;
                variable = false;
                i = end;
            } else if (c == ',' || c == ';' || (c == ')' && depth == 1)) {
                ajoute(out, texte, literal);
                texte.setLength(0);
                literal = variable = false;
                if (c != ',') break;
            } else {
                if (c == '(') depth++;
                if (c == ')') depth--;
                if (Character.isJavaIdentifierStart(c) && !variable) {
                    texte.append('X');
                    variable = true;
                }
                if (c == '+') variable = false;
            }
        }
        return out;
    }

    private static void ajoute(List<String> out, StringBuilder texte, boolean literal) {
        // "List.of(" in front of a first paragraph is code, not text.
        String t = texte.toString().replaceFirst("^X(?=Bonjour)", "");
        boolean prose = t.replace("X", "").matches("(?s).*\\p{L}{2,}.*") && !t.startsWith("/") && !t.matches("[A-Z_]+");
        if (literal && prose && !t.matches("X?/.*")) out.add(t);
    }
}
