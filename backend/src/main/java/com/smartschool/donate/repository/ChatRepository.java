package com.smartschool.donate.repository;

import com.smartschool.donate.model.Chat;
import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.User;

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

}