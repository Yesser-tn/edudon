package com.edudon.service;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.edudon.model.Chat;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.User;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.StatutDon;
import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.ChatRepository;
import com.edudon.repository.DemandeRepository;
import com.edudon.repository.DonRepository;

/**
 * Cancelling an accepted handover. Without it an item could stay reserved for good when one
 * side stopped answering. Either person may cancel until one of them confirmed the handover:
 * the item becomes available again and the requests closed when it was assigned reopen.
 */
@Service
public class RemiseService {

    private static final Logger log = LoggerFactory.getLogger(RemiseService.class);
    // Texts chosen at run time; each has its line in i18n/ar.tsv.
    static final String DEMANDES_EN_ATTENTE = "Des demandes pour cet article attendent votre réponse dans « Demandes reçues ».";
    static final String RIEN_A_FAIRE = "Vous n'avez rien à faire : de nouvelles demandes pourront arriver.";
    static final String VOIR_DEMANDES = "Voir les demandes";
    static final String VOIR_DONS = "Voir mes dons";

    private final ChatRepository chatRepository;
    private final DemandeRepository demandeRepository;
    private final DonRepository donRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final MatchingService matchingService;
    private final Verrous verrous;

    public RemiseService(ChatRepository chatRepository, DemandeRepository demandeRepository,
                         DonRepository donRepository, NotificationService notificationService,
                         EmailService emailService, MatchingService matchingService, Verrous verrous) {
        this.chatRepository = chatRepository;
        this.demandeRepository = demandeRepository;
        this.donRepository = donRepository;
        this.notificationService = notificationService;
        this.emailService = emailService;
        this.matchingService = matchingService;
        this.verrous = verrous;
    }

    /** Whether this handover can still be cancelled (shown as a button in Messages). */
    public static boolean annulable(Chat chat) {
        Demande demande = chat.getDemande();
        return demande != null && demande.getDon() != null
            && demande.getStatut() == StatutDemande.APPROUVEE
            && chat.getCompletedAt() == null
            && !chat.isDonateurConfirmed() && !chat.isBeneficiaireConfirmed();
    }

    /** @param chat already checked: {@code user} is one of its two participants */
    @Transactional
    public Chat annuler(Chat chat, User user) {
        verrous.prendre(chat);
        Demande demande = chat.getDemande();
        if (demande == null || demande.getDon() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cette remise ne peut plus être annulée");
        }
        Don don = demande.getDon();
        verrous.prendre(don);
        verrous.prendre(demande);
        if (chat.isDonateurConfirmed() || chat.isBeneficiaireConfirmed()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "La remise a déjà été confirmée : elle ne peut plus être annulée");
        }
        if (!annulable(chat)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cette remise ne peut plus être annulée");
        }

        boolean parDonateur = chat.getDonateur().getId().equals(user.getId());
        String article = don.getArticleNom();

        demande.setStatut(StatutDemande.ANNULEE);
        demandeRepository.save(demande);

        don.setStatut(StatutDon.DISPONIBLE);
        // Accepting was a sign the item was there: the availability clock restarts from it.
        LocalDateTime acceptee = chat.getAcceptedAt();
        if (acceptee != null && (don.getDateConfirmation() == null || don.getDateConfirmation().isBefore(acceptee))) {
            don.setDateConfirmation(acceptee);
        }
        donRepository.save(don);

        chat.clearPositions();   // privacy: no handover to plan any more
        chatRepository.save(chat);

        int rouvertes = don.isArchived() ? 0 : rouvrirDemandes(don, article);

        if (parDonateur) {
            prevenirBeneficiaire(chat, user, article);
        } else {
            prevenirDonateur(chat, user, article, rouvertes);
        }
        if (rouvertes == 0 && !don.isArchived()) {
            matchingService.alertFamilies(don);
        }
        log.info("Handover of don {} cancelled by the {} ({} request(s) reopened)",
            don.getId(), parDonateur ? "donor" : "beneficiary", rouvertes);
        return chat;
    }

    /** Requests closed only because the item went to someone else wait for an answer again. */
    private int rouvrirDemandes(Don don, String article) {
        int count = 0;
        List<Demande> fermees = demandeRepository.findByDonAndStatutAndArchivedFalse(don, StatutDemande.REJETEE);
        for (Demande d : fermees) {
            if (!d.isFermeeParAttribution()) continue;
            d.setFermeeParAttribution(false);
            if (d.getBeneficiaire().isDeleted()) {
                demandeRepository.save(d);
                continue;
            }
            d.setStatut(StatutDemande.EN_ATTENTE);
            demandeRepository.save(d);
            notificationService.create(d.getBeneficiaire(), TypeNotification.MATCH, "/beneficiaire/mes-demandes",
                "« " + article + " » est de nouveau disponible : votre demande attend à nouveau la réponse du donateur.");
            count++;
        }
        return count;
    }

    private void prevenirBeneficiaire(Chat chat, User donateur, String article) {
        User beneficiaire = chat.getBeneficiaire();
        notificationService.create(beneficiaire, TypeNotification.REFUSEE, "/beneficiaire/parcourir",
            donateur.getPrenom() + " a annulé la remise de « " + article + " ». D'autres dons similaires sont peut-être disponibles.");
        if (beneficiaire.isDeleted()) return;
        emailService.sendNotification(beneficiaire.getEmail(),
            "La remise de « " + article + " » est annulée",
            "La remise est annulée",
            List.of(
                "Bonjour " + beneficiaire.getPrenom() + ",",
                donateur.getPrenom() + " a annulé la remise de « " + article + " ». L'article ne vous est donc plus réservé.",
                "D'autres dons similaires sont peut-être disponibles : n'hésitez pas à regarder."),
            "Trouver un article", "/beneficiaire/parcourir");
    }

    private void prevenirDonateur(Chat chat, User beneficiaire, String article, int rouvertes) {
        User donateur = chat.getDonateur();
        String lien = rouvertes > 0 ? "/donateur/demandes-recues" : "/donateur/mes-dons";
        notificationService.create(donateur, TypeNotification.REMISE, lien,
            beneficiaire.getPrenom() + " a annulé la remise de « " + article + " ». L'article est de nouveau visible par les bénéficiaires.");
        if (donateur.isDeleted()) return;
        String suite = rouvertes > 0 ? DEMANDES_EN_ATTENTE : RIEN_A_FAIRE;
        String bouton = rouvertes > 0 ? VOIR_DEMANDES : VOIR_DONS;
        emailService.sendNotification(donateur.getEmail(),
            "La remise de « " + article + " » est annulée",
            "La remise est annulée",
            List.of(
                "Bonjour " + donateur.getPrenom() + ",",
                beneficiaire.getPrenom() + " a annulé la remise de « " + article + " ». L'article est de nouveau visible par les bénéficiaires.",
                suite),
            bouton, lien);
    }
}
