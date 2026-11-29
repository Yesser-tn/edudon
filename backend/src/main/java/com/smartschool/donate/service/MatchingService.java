package com.smartschool.donate.service;

import com.smartschool.donate.model.enums.TypeNotification;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.User;
import com.smartschool.donate.model.enums.StatutDemande;
import com.smartschool.donate.model.enums.StatutDon;
import com.smartschool.donate.model.enums.TypeDemande;
import com.smartschool.donate.repository.DemandeRepository;
import com.smartschool.donate.repository.DonRepository;

/**
 * Connects general needs ("je cherche un cartable") and dons of the same kind:
 * families hear about a matching new don straight away, and each form shows
 * what is already waiting on the other side.
 */
@Service
public class MatchingService {

    private static final Logger log = LoggerFactory.getLogger(MatchingService.class);
    /** Never alert more families than this for one don (the closest come first). */
    private static final int MAX_ALERTS = 20;
    private static final int ALERT_COOLDOWN_HOURS = 24;

    private final DemandeRepository demandeRepository;
    private final DonRepository donRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    public MatchingService(DemandeRepository demandeRepository, DonRepository donRepository,
                           NotificationService notificationService, EmailService emailService) {
        this.demandeRepository = demandeRepository;
        this.donRepository = donRepository;
        this.notificationService = notificationService;
        this.emailService = emailService;
    }

    public record Count(long total, long memeRegion) {}

    // ── New don → families with that need ───────────────────────────────────

    /** Tells families whose open need matches this freshly published don. Returns how many were told. */
    public int alertFamilies(Don don) {
        if (don.getSousCategorie() == null || don.getSousCategorie().isAutre() || don.getStatut() != StatutDon.DISPONIBLE) return 0;
        User donor = don.getDonateur();
        LocalDateTime cooldown = LocalDateTime.now().minusHours(ALERT_COOLDOWN_HOURS);
        String region = Regions.governorate(don.getRegionDisponibilite()).orElse(null);

        List<Demande> matches = openNeeds(don.getSousCategorie().getId()).stream()
            .filter(d -> !d.getBeneficiaire().getId().equals(donor.getId()))
            .filter(d -> sameLevelOrUnknown(d.getNiveauScolaire(), don.getNiveauScolaire()))
            .filter(d -> d.getDerniereAlerte() == null || d.getDerniereAlerte().isBefore(cooldown))
            // Same governorate first, then the oldest needs (they have waited longest).
            .sorted(Comparator.comparing((Demande d) -> !Regions.sameGovernorate(d.getBeneficiaire().getRegion(), region))
                .thenComparing(Demande::getDateDemande, Comparator.nullsLast(Comparator.naturalOrder())))
            .limit(MAX_ALERTS)
            .toList();

        String where = region != null ? " à " + region : "";
        String search = URLEncoder.encode(don.getSousCategorie().getNom(), StandardCharsets.UTF_8);
        for (Demande need : matches) {
            User family = need.getBeneficiaire();
            String besoin = need.getArticleNom() != null && !need.getArticleNom().isBlank()
                ? need.getArticleNom() : don.getSousCategorie().getNom();
            notificationService.create(family, TypeNotification.MATCH, "/beneficiaire/parcourir?search=" + search,
                "Un don qui correspond à votre besoin « " + besoin + " » vient d'être publié" + where
                + " : « " + don.getArticleNom() + " ». Vous pouvez le demander dans « Trouver un article ».");
            emailService.sendNotification(family.getEmail(),
                "Un don correspond à votre besoin « " + besoin + " »",
                "Un article qui pourrait vous convenir",
                List.of(
                    "Bonjour " + family.getPrenom() + ",",
                    "Un donateur vient de publier « " + don.getArticleNom() + " »" + where
                        + ". Cela correspond au besoin que vous avez exprimé : « " + besoin + " ».",
                    "Les articles partent vite : si celui-ci vous convient, faites votre demande dès maintenant."),
                "Voir l'article", "/beneficiaire/parcourir?search=" + search);
            need.setDerniereAlerte(LocalDateTime.now());
        }
        demandeRepository.saveAll(matches);
        if (!matches.isEmpty()) {
            log.info("Don {} matched {} open need(s)", don.getId(), matches.size());
        }
        return matches.size();
    }

    // ── Hints shown while filling a form ─────────────────────────────────────

    /** For a donor choosing what to give: families waiting for this kind of item. */
    public Count openNeedsCount(Long sousCategorieId, String niveau, String region, User viewer) {
        List<Demande> needs = openNeeds(sousCategorieId).stream()
            .filter(d -> viewer == null || !d.getBeneficiaire().getId().equals(viewer.getId()))
            .filter(d -> sameLevelOrUnknown(d.getNiveauScolaire(), niveau))
            .toList();
        long near = needs.stream().filter(d -> Regions.sameGovernorate(d.getBeneficiaire().getRegion(), region)).count();
        return new Count(needs.size(), near);
    }

    /** For a family about to post a need: items of this kind already on offer. */
    public Count availableDonsCount(Long sousCategorieId, String niveau, User viewer) {
        List<Don> dons = donRepository.findAvailableBySousCategorie(StatutDon.DISPONIBLE, sousCategorieId).stream()
            .filter(d -> !d.getDonateur().isDeleted())
            .filter(d -> !d.isEnPause())
            .filter(d -> viewer == null || !d.getDonateur().getId().equals(viewer.getId()))
            .filter(d -> sameLevelOrUnknown(d.getNiveauScolaire(), niveau))
            .toList();
        String region = viewer != null ? viewer.getRegion() : null;
        long near = dons.stream()
            .filter(d -> Regions.sameGovernorate(Optional.ofNullable(d.getRegionDisponibilite()).orElse(d.getDonateur().getRegion()), region))
            .count();
        return new Count(dons.size(), near);
    }

    private List<Demande> openNeeds(Long sousCategorieId) {
        if (sousCategorieId == null) return List.of();
        return demandeRepository.findByTypeAndStatutAndArchivedFalseAndSousCategorie_IdAndSousCategorie_AutreFalse(
                TypeDemande.LIBRE, StatutDemande.EN_ATTENTE, sousCategorieId).stream()
            .filter(d -> !d.getBeneficiaire().isDeleted())
            .toList();
    }

    /** A level only rules a match out when both sides gave one and they differ. */
    private static boolean sameLevelOrUnknown(String a, String b) {
        if (a == null || a.isBlank() || b == null || b.isBlank()) return true;
        return a.trim().equalsIgnoreCase(b.trim());
    }
}
