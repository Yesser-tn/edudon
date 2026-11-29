package com.smartschool.donate.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.User;
import com.smartschool.donate.model.enums.StatutDemande;
import com.smartschool.donate.model.enums.TypeDemande;

public interface DemandeRepository extends JpaRepository<Demande, Long> {
    List<Demande> findByBeneficiaireAndArchivedFalse(User user);
    List<Demande> findByDonAndArchivedFalse(Don don);
    List<Demande> findByDonAndStatutAndArchivedFalse(Don don, StatutDemande statut);
    List<Demande> findByDon_DonateurAndArchivedFalse(User donateur);
    List<Demande> findByDon_DonateurAndStatutAndArchivedFalse(User donateur, StatutDemande statut);
    List<Demande> findByTypeAndStatutAndArchivedFalse(TypeDemande type, StatutDemande statut);
    List<Demande> findByTypeAndStatutAndArchivedFalseAndSousCategorie_IdAndSousCategorie_AutreFalse(TypeDemande type, StatutDemande statut, Long sousCategorieId);
    List<Demande> findAllByArchivedFalse();
    long countByDon_DonateurAndStatutAndArchivedFalse(User donateur, StatutDemande statut);
    long countByBeneficiaire(User beneficiaire);
     boolean existsByBeneficiaireAndDonAndStatutInAndArchivedFalse(
    User user,
    Don don,
    List<StatutDemande> statuts
    );
    List<Demande> findByDon(Don don);

    List<Demande> findByBeneficiaire(User user);
    Optional<Demande> findFirstByBeneficiaireAndDonAndArchivedFalseOrderByDateDemandeDesc(User user, Don don);

    long countByBeneficiaireAndDonAndStatutAndArchivedFalse(
        User user,
        Don don,
        StatutDemande statut
    );
    List<Demande> findByBeneficiaireAndDonAndArchivedFalse(User user, Don don);
    List<Demande> findTop5ByBeneficiaireOrderByDateDemandeDesc(User user);

    /** Families who actually received at least one item. */
    @org.springframework.data.jpa.repository.Query(
        "select count(distinct d.beneficiaire.id) from Demande d "
      + "where d.statut = com.smartschool.donate.model.enums.StatutDemande.APPROUVEE "
      + "and d.don.statut = com.smartschool.donate.model.enums.StatutDon.DISTRIBUE")
    long countFamillesAidees();

    /** Items this family actually received (handover confirmed). */
    @org.springframework.data.jpa.repository.Query(
        "select count(d) from Demande d where d.beneficiaire = :user "
      + "and d.statut = com.smartschool.donate.model.enums.StatutDemande.APPROUVEE "
      + "and d.don.statut = com.smartschool.donate.model.enums.StatutDon.DISTRIBUE")
    long countArticlesRecus(@org.springframework.data.repository.query.Param("user") User user);
}
