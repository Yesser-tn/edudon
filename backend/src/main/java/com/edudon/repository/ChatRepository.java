package com.edudon.repository;

import com.edudon.model.Chat;
import com.edudon.model.Demande;
import com.edudon.model.User;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ChatRepository extends JpaRepository<Chat, Long> {

    Optional<Chat> findByDemande(Demande demande);
    Optional<Chat> findByDemandeId(Long demandeId);
    List<Chat> findByDonateurOrBeneficiaireOrderByCreatedAtDesc(
    User donateur,
    User beneficiaire
    );

    /** Accepted handovers not completed yet, with what the follow-up needs. */
    @org.springframework.data.jpa.repository.Query("select c from Chat c join fetch c.demande d join fetch d.don "
        + "join fetch c.donateur join fetch c.beneficiaire "
        + "where d.statut = com.edudon.model.enums.StatutDemande.APPROUVEE "
        + "and c.completedAt is null and c.acceptedAt is not null")
    List<Chat> findRemisesEnCours();

}