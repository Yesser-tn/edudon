package com.edudon.service;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.edudon.model.Chat;
import com.edudon.model.User;
import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.ChatRepository;

/**
 * Follows up accepted handovers that do not happen, so an item is never reserved forever.
 * Each step is sent once:
 * <ul>
 *   <li>after {@value #RELANCE_JOURS} days with no handover, both people are asked where it stands;</li>
 *   <li>after {@value #LIBERATION_JOURS} days, the donor is offered to cancel it and propose the item again;</li>
 *   <li>when one person confirmed the handover and the other did not after {@value #RELANCE_JOURS} days,
 *       the other is asked to confirm.</li>
 * </ul>
 * Nothing is cancelled automatically: the people involved decide.
 */
@Service
public class SuiviRemiseService {

    private static final Logger log = LoggerFactory.getLogger(SuiviRemiseService.class);
    static final int RELANCE_JOURS = 7;
    static final int LIBERATION_JOURS = 14;

    private final ChatRepository chatRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    public SuiviRemiseService(ChatRepository chatRepository, NotificationService notificationService,
                              EmailService emailService) {
        this.chatRepository = chatRepository;
        this.notificationService = notificationService;
        this.emailService = emailService;
    }

    @Scheduled(fixedDelayString = "${app.jobs.handover.delay-ms:3600000}", initialDelay = 420_000)
    @Transactional
    public void suivreLesRemises() {
        LocalDateTime now = LocalDateTime.now();
        int envois = 0;
        for (Chat chat : chatRepository.findRemisesEnCours()) {
            envois += suivre(chat, now);
        }
        if (envois > 0) log.info("Sent {} handover follow-up(s)", envois);
    }

    /** Returns how many follow-ups were sent for this handover. Package-visible for tests. */
    int suivre(Chat chat, LocalDateTime now) {
        LocalDateTime acceptee = chat.getAcceptedAt();
        if (acceptee == null || chat.getCompletedAt() != null) return 0;
        LocalDateTime relance = now.minusDays(RELANCE_JOURS);
        int envois = 0;

        boolean donneurOk = chat.isDonateurConfirmed();
        boolean receveurOk = chat.isBeneficiaireConfirmed();

        if (!donneurOk && !receveurOk) {
            if (chat.getRelanceRemiseAt() == null && acceptee.isBefore(relance)) {
                demanderOuEnEst(chat, chat.getDonateur(), true);
                demanderOuEnEst(chat, chat.getBeneficiaire(), false);
                chat.setRelanceRemiseAt(now);
                envois += 2;
            }
            if (chat.getLiberationProposeeAt() == null && acceptee.isBefore(now.minusDays(LIBERATION_JOURS))) {
                proposerLiberation(chat);
                chat.setLiberationProposeeAt(now);
                envois++;
            }
        } else if (donneurOk != receveurOk && chat.getRelanceConfirmationAt() == null
                && acceptee.isBefore(relance)
                && chat.getFirstConfirmationAt() != null && chat.getFirstConfirmationAt().isBefore(relance)) {
            demanderConfirmation(chat, donneurOk);
            chat.setRelanceConfirmationAt(now);
            envois++;
        }
        if (envois > 0) chatRepository.save(chat);
        return envois;
    }

    private static String nomComplet(User u) {
        return (u.getPrenom() + " " + u.getNom()).trim();
    }

    private static String article(Chat chat) {
        return chat.getDemande().getDon().getArticleNom();
    }

    private static String conversation(Chat chat, boolean pourDonateur) {
        return (pourDonateur ? "/donateur/messages/" : "/beneficiaire/messages/") + chat.getDemande().getId();
    }

    private void demanderOuEnEst(Chat chat, User personne, boolean pourDonateur) {
        String article = article(chat);
        String lien = conversation(chat, pourDonateur);
        notificationService.create(personne, TypeNotification.REMISE, lien,
            "Où en est la remise de « " + article + " » ? Si elle n'est plus possible, vous pouvez l'annuler dans Messages : l'article redeviendra disponible.");
        if (personne.isDeleted()) return;
        emailService.sendNotification(personne.getEmail(),
            "Où en est la remise de « " + article + " » ?",
            "Où en est la remise ?",
            List.of(
                "Bonjour " + personne.getPrenom() + ",",
                "« " + article + " » a été attribué il y a une semaine, mais la remise n'a pas encore été confirmée.",
                "Si vous avez convenu d'un rendez-vous, parfait. Sinon, écrivez à l'autre personne dans Messages. "
                    + "Si la remise n'est plus possible, annulez-la : l'article redeviendra disponible pour quelqu'un d'autre."),
            "Ouvrir la conversation", lien);
    }

    private void proposerLiberation(Chat chat) {
        User donateur = chat.getDonateur();
        String article = article(chat);
        String lien = conversation(chat, true);
        notificationService.create(donateur, TypeNotification.REMISE, lien,
            "Toujours pas de remise pour « " + article + " » après deux semaines. Sans nouvelles, vous pouvez annuler la remise dans Messages pour proposer l'article à quelqu'un d'autre.");
        notificationService.notifierAdmins(TypeNotification.REMISE, "/admin/demandes",
            "Remise bloquée depuis deux semaines : « " + article + " », de " + nomComplet(donateur) + " à "
            + nomComplet(chat.getBeneficiaire()) + ". Les deux ont été relancés ; vous pouvez les contacter si besoin.");
        if (donateur.isDeleted()) return;
        emailService.sendNotification(donateur.getEmail(),
            "« " + article + " » attend toujours sa remise",
            "Proposer l'article à quelqu'un d'autre ?",
            List.of(
                "Bonjour " + donateur.getPrenom() + ",",
                "Cela fait deux semaines que « " + article + " » est réservé pour " + chat.getBeneficiaire().getPrenom()
                    + ", et la remise n'a toujours pas eu lieu.",
                "Si vous n'avez plus de nouvelles, vous pouvez annuler la remise depuis la conversation : "
                    + "l'article redeviendra visible et d'autres personnes pourront le demander."),
            "Ouvrir la conversation", lien);
    }

    /** One side confirmed, the other did not: the same wording as the confirmation notice itself. */
    private void demanderConfirmation(Chat chat, boolean donateurAConfirme) {
        String article = article(chat);
        User personne = donateurAConfirme ? chat.getBeneficiaire() : chat.getDonateur();
        String lien = conversation(chat, !donateurAConfirme);
        String texte = donateurAConfirme
            ? chat.getDonateur().getPrenom() + " indique vous avoir remis « " + article + " ». Merci de confirmer la réception dans Messages."
            : chat.getBeneficiaire().getPrenom() + " confirme avoir bien reçu « " + article + " ». Merci de confirmer la remise dans Messages.";
        notificationService.create(personne, TypeNotification.REMISE, lien, texte);
        if (personne.isDeleted()) return;
        emailService.sendNotification(personne.getEmail(),
            "Merci de confirmer la remise de « " + article + " »",
            "Une confirmation manque",
            List.of(
                "Bonjour " + personne.getPrenom() + ",",
                texte,
                "Une fois la remise confirmée des deux côtés, l'échange est terminé."),
            "Ouvrir la conversation", lien);
    }
}
