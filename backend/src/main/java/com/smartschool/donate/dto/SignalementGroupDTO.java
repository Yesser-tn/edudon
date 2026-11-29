package com.smartschool.donate.dto;

import java.time.LocalDateTime;
import java.util.List;

/** One reported don as the admin sees it: the don, and every open report about it. */
public record SignalementGroupDTO(
    DonResponseDTO don,
    int total,
    boolean masque,
    LocalDateTime dernierSignalement,
    List<Item> signalements
) {
    public record Item(Long id, String auteur, String motif, String commentaire, LocalDateTime createdAt) {}
}
