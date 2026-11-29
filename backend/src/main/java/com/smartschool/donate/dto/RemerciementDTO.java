package com.smartschool.donate.dto;

import java.time.LocalDateTime;

import com.smartschool.donate.model.Remerciement;
import com.smartschool.donate.service.Regions;

/** Thank-you note views. Each audience gets only what it should see. */
public final class RemerciementDTO {

    private RemerciementDTO() {}

    /** For the donor and the family themselves (inside the app). */
    public record View(Long id, Long demandeId, String message, String auteurPrenom, String article,
                       boolean publicConsent, boolean lu, LocalDateTime createdAt) {
        public static View of(Remerciement r) {
            return new View(r.getId(), r.getDemande().getId(), r.getMessage(), r.getAuteur().getPrenom(),
                articleOf(r), r.isPublicConsent(), r.isLu(), r.getCreatedAt());
        }
    }

    /** For the public welcome page: no name, governorate only. */
    public record PublicView(Long id, String message, String article, String region, LocalDateTime createdAt) {
        public static PublicView of(Remerciement r) {
            String region = Regions.governorate(r.getAuteur().getRegion()).orElse(null);
            String article = r.getDemande().getDon() != null
                ? r.getDemande().getDon().getSousCategorie().getNomPublic() : null;
            return new PublicView(r.getId(), r.getMessage(), article, region, r.getCreatedAt());
        }
    }

    /** For the admin moderation list. */
    public record AdminView(Long id, String message, String auteur, String destinataire, String article,
                            boolean publicConsent, boolean masque, LocalDateTime createdAt) {
        public static AdminView of(Remerciement r) {
            return new AdminView(r.getId(), r.getMessage(),
                r.getAuteur().getPrenom() + " " + r.getAuteur().getNom(),
                r.getDestinataire().getPrenom() + " " + r.getDestinataire().getNom(),
                articleOf(r), r.isPublicConsent(), r.isMasque(), r.getCreatedAt());
        }
    }

    /** Body of POST /remerciements. */
    public record Request(Long demandeId, String message, Boolean publicConsent) {}

    private static String articleOf(Remerciement r) {
        return r.getDemande().getDon() != null ? r.getDemande().getDon().getArticleNom() : null;
    }
}
