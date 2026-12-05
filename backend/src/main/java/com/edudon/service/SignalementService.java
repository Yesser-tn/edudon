package com.edudon.service;

import com.edudon.model.enums.TypeNotification;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.edudon.dto.SignalementGroupDTO;
import com.edudon.dto.SignalementRequestDTO;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.Signalement;
import com.edudon.model.User;
import com.edudon.model.enums.MotifSignalement;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.StatutDon;
import com.edudon.model.enums.StatutSignalement;
import com.edudon.repository.DemandeRepository;
import com.edudon.repository.DonRepository;
import com.edudon.repository.SignalementRepository;

/**
 * Community moderation: dons go online immediately, members report problems,
 * and a don reported by {@value #HIDE_THRESHOLD} different people is hidden until an admin decides.
 */
@Service
public class SignalementService {

    public static final int HIDE_THRESHOLD = 3;

    private final SignalementRepository signalementRepository;
    private final DonRepository donRepository;
    private final DemandeRepository demandeRepository;
    private final UserService userService;
    private final DonService donService;
    private final NotificationService notificationService;
    private final com.edudon.security.RateLimiter limiter;

    public SignalementService(SignalementRepository signalementRepository, DonRepository donRepository,
                              DemandeRepository demandeRepository, UserService userService,
                              DonService donService, NotificationService notificationService,
                              com.edudon.security.RateLimiter limiter) {
        this.signalementRepository = signalementRepository;
        this.donRepository = donRepository;
        this.demandeRepository = demandeRepository;
        this.userService = userService;
        this.donService = donService;
        this.notificationService = notificationService;
        this.limiter = limiter;
    }

    /** Reasons as the admin reads them. */
    private static final Map<MotifSignalement, String> MOTIFS = Map.of(
        MotifSignalement.PHOTO_TROMPEUSE, "photo trompeuse",
        MotifSignalement.ARTICLE_NON_SCOLAIRE, "pas un article scolaire",
        MotifSignalement.CONTENU_INAPPROPRIE, "contenu inapproprié",
        MotifSignalement.ARNAQUE, "arnaque suspectée",
        MotifSignalement.AUTRE, "autre raison");

    // ── Members ───────────────────────────────────────────────────────────────

    @Transactional
    public void signaler(Long donId, SignalementRequestDTO request) {
        User me = userService.getCurrentUser();
        limiter.check("report:" + me.getId(), 20, java.time.Duration.ofHours(1));
        Don don = findDon(donId);

        if (don.getDonateur().getId().equals(me.getId())) {
            throw InputValidator.bad("Vous ne pouvez pas signaler votre propre don.");
        }
        if (don.isArchived() || don.getStatut() == StatutDon.REJETE) {
            throw InputValidator.bad("Ce don n'est plus en ligne.");
        }
        if (signalementRepository.existsByDonAndAuteur(don, me)) {
            throw InputValidator.bad("Vous avez déjà signalé ce don. Merci, nous nous en occupons.");
        }
        MotifSignalement motif = parseMotif(request == null ? null : request.getMotif());
        String commentaire = InputValidator.optional(request.getCommentaire(), "Le commentaire", 500);
        if (motif == MotifSignalement.AUTRE && (commentaire == null || commentaire.isBlank())) {
            throw InputValidator.bad("Merci de préciser le problème en quelques mots.");
        }

        Signalement s = new Signalement();
        s.setDon(don);
        s.setAuteur(me);
        s.setMotif(motif);
        s.setCommentaire(commentaire);
        try {
            signalementRepository.saveAndFlush(s);
        } catch (DataIntegrityViolationException e) {
            throw InputValidator.bad("Vous avez déjà signalé ce don. Merci, nous nous en occupons.");
        }

        long open = signalementRepository.countByDonAndStatut(don, StatutSignalement.EN_ATTENTE);
        if (open >= HIDE_THRESHOLD && don.getStatut() == StatutDon.DISPONIBLE) {
            don.setStatut(StatutDon.EN_ATTENTE);
            donRepository.save(don);
            notificationService.create(don.getDonateur(), TypeNotification.MODERATION, "/donateur/mes-dons",
                "Votre don « " + article(don) + " » a été signalé par plusieurs membres. Il est masqué le temps "
                + "que notre équipe le vérifie ; vous serez informé(e) de la décision.");
            notificationService.notifierAdmins(TypeNotification.MODERATION, "/admin/signalements",
                "À vérifier : « " + article(don) + " » a été signalé par " + open + " membres et est maintenant masqué. "
                + "Gardez-le ou retirez-le dans Signalements.");
        } else {
            notificationService.notifierAdmins(TypeNotification.MODERATION, "/admin/signalements",
                "Nouveau signalement pour « " + article(don) + " » : " + MOTIFS.get(motif)
                + (open > 1 ? " (" + open + " signalements au total)." : "."));
        }
    }

    // ── Admin ─────────────────────────────────────────────────────────────────

    public List<SignalementGroupDTO> listOpen() {
        Map<Long, List<Signalement>> byDon = new LinkedHashMap<>();
        for (Signalement s : signalementRepository.findByStatutOrderByCreatedAtDesc(StatutSignalement.EN_ATTENTE)) {
            byDon.computeIfAbsent(s.getDon().getId(), k -> new java.util.ArrayList<>()).add(s);
        }
        return byDon.values().stream()
            .map(list -> {
                Don don = list.get(0).getDon();
                List<SignalementGroupDTO.Item> items = list.stream()
                    .map(s -> new SignalementGroupDTO.Item(s.getId(),
                        s.getAuteur().getPrenom() + " " + s.getAuteur().getNom(),
                        s.getMotif().name(), s.getCommentaire(), s.getCreatedAt()))
                    .toList();
                return new SignalementGroupDTO(donService.convertToDTO(don, null), list.size(),
                    don.getStatut() == StatutDon.EN_ATTENTE, list.get(0).getCreatedAt(), items);
            })
            // Hidden dons and the most-reported first.
            .sorted(Comparator.comparing(SignalementGroupDTO::masque).reversed()
                .thenComparing(Comparator.comparingInt(SignalementGroupDTO::total).reversed()))
            .toList();
    }

    public long countOpen() {
        return signalementRepository.countDistinctDonsByStatut(StatutSignalement.EN_ATTENTE);
    }

    /** The reports were unfounded: the don stays (or goes back) online. */
    @Transactional
    public void conserver(Long donId) {
        Don don = findDon(donId);
        close(don, StatutSignalement.CONSERVE);
        if (don.getStatut() == StatutDon.EN_ATTENTE && !don.isArchived()) {
            don.setStatut(StatutDon.DISPONIBLE);
            donRepository.save(don);
            notificationService.create(don.getDonateur(), TypeNotification.MODERATION, "/donateur/mes-dons",
                "Bonne nouvelle : après vérification, votre don « " + article(don) + " » est de nouveau visible.");
        }
    }

    /** The reports were right: the don is taken down and waiting requests are closed. */
    @Transactional
    public void retirer(Long donId) {
        Don don = findDon(donId);
        if (don.getStatut() == StatutDon.DISTRIBUE) {
            throw InputValidator.bad("Ce don a déjà été remis : il ne peut plus être retiré.");
        }
        close(don, StatutSignalement.RETIRE);
        don.setStatut(StatutDon.REJETE);
        donRepository.save(don);

        for (Demande d : demandeRepository.findByDonAndArchivedFalse(don)) {
            if (d.getStatut() == StatutDemande.EN_ATTENTE || d.getStatut() == StatutDemande.APPROUVEE) {
                d.setStatut(StatutDemande.REJETEE);
                demandeRepository.save(d);
                notificationService.create(d.getBeneficiaire(), TypeNotification.REFUSEE, "/beneficiaire/mes-demandes",
                    "« " + article(don) + " » a été retiré de la plateforme. Votre demande a donc été clôturée.");
            }
        }
        notificationService.create(don.getDonateur(), TypeNotification.MODERATION, "/donateur/mes-dons",
            "Votre don « " + article(don) + " » a été retiré suite à des signalements. Si vous pensez qu'il "
            + "s'agit d'une erreur, vous pouvez le publier à nouveau avec des photos de l'article.");
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private void close(Don don, StatutSignalement decision) {
        List<Signalement> open = signalementRepository.findByDonAndStatutOrderByCreatedAtDesc(don, StatutSignalement.EN_ATTENTE);
        open.forEach(s -> s.setStatut(decision));
        signalementRepository.saveAll(open);
    }

    private Don findDon(Long id) {
        return donRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Don introuvable"));
    }

    private static MotifSignalement parseMotif(String value) {
        if (value == null || value.isBlank()) {
            throw InputValidator.bad("Merci de choisir un motif.");
        }
        try {
            return MotifSignalement.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw InputValidator.bad("Motif de signalement inconnu.");
        }
    }

    private static String article(Don don) {
        return don != null ? don.getArticleNom() : "article";
    }
}
