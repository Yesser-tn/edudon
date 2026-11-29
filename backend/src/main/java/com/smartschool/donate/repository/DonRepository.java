package com.smartschool.donate.repository;

import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.User;
import com.smartschool.donate.model.enums.StatutDemande;
import com.smartschool.donate.model.enums.StatutDon;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface DonRepository extends JpaRepository<Don, Long> {
    List<Don> findByDonateur(User donateur);
    List<Don> findByArchivedFalse();
    List<Don> findByDonateurAndArchivedFalse(User donateur);

    List<Don> findByDonateurAndArchivedFalseOrderByDateDonDesc(User donateur);
    List<Don> findByStatutAndArchivedFalse(StatutDon statut);
    long countByDonateur(User donateur);
    long countByDonateurAndStatut(User donateur, StatutDon statut);

    @Query("select d from Don d where d.statut = :statut and d.archived = false and d.sousCategorie.id = :sousCategorieId and d.sousCategorie.autre = false")
    List<Don> findAvailableBySousCategorie(@Param("statut") StatutDon statut,
                                                                             @Param("sousCategorieId") Long sousCategorieId);
    List<Don> findByDonateurNotAndStatut(User user, StatutDon statut);
    List<Don> findByStatutAndArchivedFalseAndDonateurNot(
    StatutDon statut,
    User donateur
    );
    List<Don> findTop5ByDonateurOrderByDateDonDesc(User user);

    // ── Public impact figures ────────────────────────────────────────────────
    long countByStatutNot(StatutDon statut);
    long countByStatutNotAndDateDonAfter(StatutDon statut, LocalDateTime after);
    long countByStatut(StatutDon statut);
    long countByStatutAndDateRemiseAfter(StatutDon statut, LocalDateTime after);
    List<Don> findTop8ByStatutAndArchivedFalseOrderByDateDonDesc(StatutDon statut);
    List<Don> findTop8ByStatutAndDateRemiseNotNullOrderByDateRemiseDesc(StatutDon statut);

    /** Available dons not confirmed since the cutoff whose donor was not asked since. */
    @Query("select d from Don d where d.statut = com.smartschool.donate.model.enums.StatutDon.DISPONIBLE "
         + "and d.archived = false and d.dateConfirmation < :cutoff "
         + "and (d.rappelDisponibiliteAt is null or d.rappelDisponibiliteAt < d.dateConfirmation)")
    List<Don> findNeedingAvailabilityCheck(@Param("cutoff") LocalDateTime cutoff);

    @Query("select count(distinct d.donateur.id) from Don d where d.statut = :statut")
    long countDistinctDonateursByStatut(@Param("statut") StatutDon statut);

    
   
    
}
