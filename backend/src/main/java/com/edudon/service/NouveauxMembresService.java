package com.edudon.service;

import java.time.LocalDateTime;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.UserRepository;

/** Once a day, tells the admins how many members joined (one notice, not one per person). */
@Service
public class NouveauxMembresService {

    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public NouveauxMembresService(UserRepository userRepository, NotificationService notificationService) {
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    @Scheduled(cron = "${app.jobs.new-members.cron:0 0 9 * * *}")
    public void resumeDuJour() {
        resumer(LocalDateTime.now());
    }

    /** Returns how many members joined in the 24 hours before {@code now}. Package-visible for tests. */
    long resumer(LocalDateTime now) {
        long nouveaux = userRepository.countByDeletedFalseAndRole_NomNotAndCreatedAtAfter("ADMIN", now.minusDays(1));
        if (nouveaux > 0) {
            notificationService.notifierAdmins(TypeNotification.INFO, "/admin/users",
                nouveaux == 1 ? "1 nouveau membre s'est inscrit depuis hier."
                              : nouveaux + " nouveaux membres se sont inscrits depuis hier.");
        }
        return nouveaux;
    }
}
