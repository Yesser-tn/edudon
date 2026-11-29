package com.smartschool.donate.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Remerciement;
import com.smartschool.donate.model.User;

public interface RemerciementRepository extends JpaRepository<Remerciement, Long> {
    Optional<Remerciement> findByDemande(Demande demande);
    boolean existsByDemande(Demande demande);
    List<Remerciement> findByDestinataireOrderByCreatedAtDesc(User destinataire);
    long countByDestinataireAndLuFalse(User destinataire);
    long countByDestinataire(User destinataire);
    long countByAuteur(User auteur);
    List<Remerciement> findTop6ByPublicConsentTrueAndMasqueFalseOrderByCreatedAtDesc();
    List<Remerciement> findAllByOrderByCreatedAtDesc();

    @Modifying
    @Query("update Remerciement r set r.lu = true where r.destinataire = :user and r.lu = false")
    int markAllReadFor(@Param("user") User user);
}
