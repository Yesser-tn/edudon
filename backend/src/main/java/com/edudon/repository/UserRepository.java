package com.edudon.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.edudon.model.User;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByResetToken(String resetToken);

    List<User> findByDeletedFalse();
    boolean existsByRole_Nom(String roleNom);

    long countByDeletedFalseAndRole_NomNot(String roleNom);

    /** Accounts with this role, e.g. "ADMIN" for moderation notices. */
    List<User> findByRole_NomAndDeletedFalse(String roleNom);

    /** Members (not of this role) who signed up after the given moment. */
    long countByDeletedFalseAndRole_NomNotAndCreatedAtAfter(String roleNom, java.time.LocalDateTime after);

    @Transactional
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE users SET token_version = token_version + 1 WHERE id = :id", nativeQuery = true)
    void endSessions(@org.springframework.data.repository.query.Param("id") Long id);

    @Transactional
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(value = "UPDATE users SET langue = :langue WHERE id = :id", nativeQuery = true)
    void updateLangue(@org.springframework.data.repository.query.Param("id") Long id,
                      @org.springframework.data.repository.query.Param("langue") String langue);
}
