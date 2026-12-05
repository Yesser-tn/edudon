package com.edudon.service;

import java.time.LocalDateTime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.edudon.repository.PendingRegistrationRepository;

/**
 * Drops sign-ups whose email code was never confirmed after a day. Accounts themselves
 * are only created once the code is confirmed, so there is nothing else to clean.
 */
@Service
public class CleanupService {

    private static final Logger log = LoggerFactory.getLogger(CleanupService.class);
    static final int KEEP_HOURS = 24;

    private final PendingRegistrationRepository pendingRegistrationRepository;

    public CleanupService(PendingRegistrationRepository pendingRegistrationRepository) {
        this.pendingRegistrationRepository = pendingRegistrationRepository;
    }

    @Scheduled(fixedDelayString = "${app.jobs.cleanup.delay-ms:3600000}", initialDelay = 60_000)
    public void deleteUnverifiedRegistrations() {
        int deleted = pendingRegistrationRepository.deleteCreatedBefore(LocalDateTime.now().minusHours(KEEP_HOURS));
        if (deleted > 0) log.info("Dropped {} unconfirmed sign-up(s)", deleted);
    }
}
