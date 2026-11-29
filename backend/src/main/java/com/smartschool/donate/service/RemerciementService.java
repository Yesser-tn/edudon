package com.smartschool.donate.service;

import com.smartschool.donate.model.enums.TypeNotification;
import java.util.List;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.smartschool.donate.dto.RemerciementDTO;
import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Remerciement;
import com.smartschool.donate.model.User;
import com.smartschool.donate.model.enums.StatutDemande;
import com.smartschool.donate.model.enums.StatutDon;
import com.smartschool.donate.repository.DemandeRepository;
import com.smartschool.donate.repository.RemerciementRepository;

/** Thank-you notes from families to donors, written once the handover is complete. */
@Service
public class RemerciementService {

    public static final int MAX_MESSAGE = 600;
    private static final int MIN_MESSAGE = 3;

    private final RemerciementRepository repo;
    private final DemandeRepository demandeRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    public RemerciementService(RemerciementRepository repo, DemandeRepository demandeRepository,
                               NotificationService notificationService, EmailService emailService) {
        this.repo = repo;
        this.demandeRepository = demandeRepository;
        this.notificationService = notificationService;
        this.emailService = emailService;
    }

    @Transactional
    public RemerciementDTO.View create(User author, RemerciementDTO.Request request) {
        if (request == null || request.demandeId() == null) {
            throw InputValidator.bad("Demande manquante");
        }
        Demande demande = demandeRepository.findById(request.demandeId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Demande introuvable"));
        if (!demande.getBeneficiaire().getId().equals(author.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seule la personne qui a reçu l'article peut remercier le donateur");
        }
        if (demande.getStatut() != StatutDemande.APPROUVEE || demande.getDon() == null
            || demande.getDon().getStatut() != StatutDon.DISTRIBUE) {
            throw InputValidator.bad("Vous pourrez remercier le donateur une fois la remise confirmée");
        }
        if (repo.existsByDemande(demande)) {
            throw InputValidator.bad("Vous avez déjà envoyé un mot pour ce don");
        }
        String message = InputValidator.required(request.message(), "Le message", MAX_MESSAGE).trim();
        if (message.length() < MIN_MESSAGE) {
            throw InputValidator.bad("Le message est trop court");
        }

        User donor = demande.getDon().getDonateur();
        Remerciement r = new Remerciement();
        r.setDemande(demande);
        r.setAuteur(author);
        r.setDestinataire(donor);
        r.setMessage(message);
        r.setPublicConsent(Boolean.TRUE.equals(request.publicConsent()));
        repo.save(r);

        String article = demande.getDon().getArticleNom();
        notificationService.create(donor, TypeNotification.MERCI, "/donateur/dashboard",
            author.getPrenom() + " vous a laissé un mot de remerciement pour « " + article + " ».");
        if (!donor.isDeleted()) {
            emailService.sendNotification(donor.getEmail(),
                "Un mot de remerciement de " + author.getPrenom(),
                author.getPrenom() + " vous dit merci",
                List.of(
                    "Bonjour " + donor.getPrenom() + ",",
                    author.getPrenom() + " a bien reçu « " + article + " » et tenait à vous laisser ce mot :",
                    "« " + message + " »",
                    "Merci pour ce geste : il compte vraiment pour la personne qui a reçu."),
                "Voir mes remerciements", "/donateur/dashboard");
        }
        return RemerciementDTO.View.of(r);
    }

    /** The note left for a request, visible to the two people of that exchange. */
    public Optional<Remerciement> forDemande(Demande demande) {
        return demande == null ? Optional.empty() : repo.findByDemande(demande);
    }

    public List<RemerciementDTO.View> received(User donor) {
        return repo.findByDestinataireOrderByCreatedAtDesc(donor).stream().map(RemerciementDTO.View::of).toList();
    }

    public long countUnread(User donor) {
        return repo.countByDestinataireAndLuFalse(donor);
    }

    @Transactional
    public void markAllRead(User donor) {
        repo.markAllReadFor(donor);
    }

    /** Latest notes the families agreed to share, without their names. */
    public List<RemerciementDTO.PublicView> publicWall() {
        return repo.findTop6ByPublicConsentTrueAndMasqueFalseOrderByCreatedAtDesc().stream()
            .filter(r -> !r.getAuteur().isDeleted())
            .map(RemerciementDTO.PublicView::of)
            .toList();
    }

    // ── Admin ─────────────────────────────────────────────────────────────────

    public List<RemerciementDTO.AdminView> all() {
        return repo.findAllByOrderByCreatedAtDesc().stream().map(RemerciementDTO.AdminView::of).toList();
    }

    @Transactional
    public RemerciementDTO.AdminView setMasque(Long id, boolean masque) {
        Remerciement r = repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message introuvable"));
        r.setMasque(masque);
        return RemerciementDTO.AdminView.of(repo.save(r));
    }
}
