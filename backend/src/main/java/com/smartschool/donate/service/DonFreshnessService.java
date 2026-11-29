package com.smartschool.donate.service;

import com.smartschool.donate.model.enums.TypeNotification;
import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.smartschool.donate.model.Don;
import com.smartschool.donate.repository.DonRepository;

/**
 * Keeps listings honest. A don nobody confirmed for {@value Don#CONFIRM_AFTER_DAYS} days
 * triggers one polite question to its donor; after {@value Don#PAUSE_AFTER_DAYS} days
 * without an answer it is simply hidden from families (see {@link Don#isEnPause()}) until
 * the donor clicks "Toujours disponible". Nothing is ever deleted.
 */
@Service
public class DonFreshnessService {

    private static final Logger log = LoggerFactory.getLogger(DonFreshnessService.class);

    private final DonRepository donRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    public DonFreshnessService(DonRepository donRepository, NotificationService notificationService,
                               EmailService emailService) {
        this.donRepository = donRepository;
        this.notificationService = notificationService;
        this.emailService = emailService;
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 300_000)
    @Transactional
    public void askDonorsToConfirm() {
        LocalDateTime now = LocalDateTime.now();
        List<Don> stale = donRepository.findNeedingAvailabilityCheck(now.minusDays(Don.CONFIRM_AFTER_DAYS));
        for (Don don : stale) {
            if (don.getDonateur() == null || don.getDonateur().isDeleted()) continue;
            String article = don.getArticleNom();
            notificationService.create(don.getDonateur(), TypeNotification.DISPONIBILITE, "/donateur/mes-dons",
                "« " + article + " » est-il toujours disponible ? Confirmez-le dans « Mes dons » pour qu'il reste visible par les bénéficiaires.");
            emailService.sendNotification(don.getDonateur().getEmail(),
                "« " + article + " » est-il toujours disponible ?",
                "Votre don est-il toujours disponible ?",
                List.of(
                    "Bonjour " + don.getDonateur().getPrenom() + ",",
                    "Vous avez proposé « " + article + " » il y a un moment. Pour que chacun ne demande "
                        + "que des articles réellement disponibles, merci de nous confirmer qu'il l'est toujours.",
                    "Sans réponse d'ici deux semaines, l'annonce sera mise en pause (elle n'est jamais supprimée) : "
                        + "un clic suffira pour la remettre en ligne."),
                "Confirmer dans Mes dons", "/donateur/mes-dons");
            don.setRappelDisponibiliteAt(now);
        }
        donRepository.saveAll(stale);
        if (!stale.isEmpty()) log.info("Asked donors to confirm {} don(s)", stale.size());
    }
}
