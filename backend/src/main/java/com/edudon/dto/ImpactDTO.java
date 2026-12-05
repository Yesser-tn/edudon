package com.edudon.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Public, anonymous figures for the welcome page. Contains no names and no free text
 * written by members: items are named by their (admin-defined) sub-category and places
 * by governorate only.
 */
public record ImpactDTO(
    long donsPublies,
    long donsCeMois,
    long remisesTerminees,
    long remisesCeMois,
    long famillesAidees,
    long donateursAyantDonne,
    long membres,
    List<Activite> activite
) {
    /** type: "DON" (a new item was offered) or "REMISE" (an item reached someone in need). */
    public record Activite(String type, String article, String categorie, String region, LocalDateTime date) {}
}
