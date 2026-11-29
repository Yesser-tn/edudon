package com.smartschool.donate.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.Signalement;
import com.smartschool.donate.model.User;
import com.smartschool.donate.model.enums.StatutSignalement;

public interface SignalementRepository extends JpaRepository<Signalement, Long> {

    boolean existsByDonAndAuteur(Don don, User auteur);

    long countByDonAndStatut(Don don, StatutSignalement statut);

    List<Signalement> findByDonAndStatutOrderByCreatedAtDesc(Don don, StatutSignalement statut);

    List<Signalement> findByStatutOrderByCreatedAtDesc(StatutSignalement statut);

    /** Dons this member already reported, so they are no longer shown to them. */
    @Query("select s.don.id from Signalement s where s.auteur = :auteur")
    List<Long> findDonIdsReportedBy(User auteur);

    @Query("select count(distinct s.don) from Signalement s where s.statut = :statut")
    long countDistinctDonsByStatut(StatutSignalement statut);
}
