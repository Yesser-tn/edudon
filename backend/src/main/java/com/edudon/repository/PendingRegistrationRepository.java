package com.edudon.repository;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import com.edudon.model.PendingRegistration;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistration, Long> {

    Optional<PendingRegistration> findByTokenHash(String tokenHash);

    /** Counts a try in one step, so parallel guesses cannot slip through. 0 = no try left. */
    @Transactional
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE pending_registrations SET verification_attempts = verification_attempts + 1 "
        + "WHERE id = :id AND verification_attempts < :max", nativeQuery = true)
    int countAttempt(@org.springframework.data.repository.query.Param("id") Long id,
                     @org.springframework.data.repository.query.Param("max") int max);

    @Transactional
    void deleteByEmailIgnoreCase(String email);

    /** One DELETE statement; returns how many sign-ups were dropped. */
    @Transactional
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("delete from PendingRegistration p where p.createdAt < :cutoff")
    int deleteCreatedBefore(@org.springframework.data.repository.query.Param("cutoff") LocalDateTime cutoff);
}
