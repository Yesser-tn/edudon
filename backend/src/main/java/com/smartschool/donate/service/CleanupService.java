package com.smartschool.donate.service;

import java.time.LocalDateTime;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.smartschool.donate.repository.PendingRegistrationRepository;
import com.smartschool.donate.repository.UserRepository;

/** Hourly housekeeping of sign-ups that were never confirmed. */
@Service
public class CleanupService {

    private final UserRepository userRepository;
    private final PendingRegistrationRepository pendingRegistrationRepository;

    public CleanupService(UserRepository userRepository,
                          PendingRegistrationRepository pendingRegistrationRepository) {
        this.userRepository = userRepository;
        this.pendingRegistrationRepository = pendingRegistrationRepository;
    }

    @Scheduled(fixedRate = 3_600_000)
    public void deleteUnverifiedRegistrations() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(24);
        pendingRegistrationRepository.deleteByCreatedAtBefore(cutoff);
        userRepository.deleteByIsVerifiedFalseAndCreatedAtBefore(cutoff);
    }
}
