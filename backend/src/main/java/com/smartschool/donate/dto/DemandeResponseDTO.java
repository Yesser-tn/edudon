package com.smartschool.donate.dto;

import java.time.LocalDateTime;

public class DemandeResponseDTO {
    private Long id;
    private String type;
    private String statut;
    private LocalDateTime dateDemande;
    private String justification;
    private String details;
    
    // Beneficiaire info
    private String beneficiaireNom;
    private String beneficiairePrenom;
    private String beneficiaireRegion;
    /** Family's track record, shown to the donor reviewing the request. */
    private ConfianceDTO beneficiaireConfiance;

    // Don info (for SPECIFIQUE)
    private Long donId;
    private String donCategorie;
    private String donSousCategorie;
    private String donArticleNom;
    private String donNiveauScolaire;

    // For LIBRE
    private String sousCategorie;
    private String niveauScolaire;
    private String articleNom;
    private boolean alreadyRequested;
    private String photoUrl;
    private String donStatut;
    private Long sousCategorieId;

    public Long getSousCategorieId() { return sousCategorieId; }
    public void setSousCategorieId(Long sousCategorieId) { this.sousCategorieId = sousCategorieId; }

    public String getDonStatut() { return donStatut; }
    public void setDonStatut(String donStatut) { this.donStatut = donStatut; }
    public Long getId() { return id; }
    public ConfianceDTO getBeneficiaireConfiance() { return beneficiaireConfiance; }
    public void setBeneficiaireConfiance(ConfianceDTO beneficiaireConfiance) { this.beneficiaireConfiance = beneficiaireConfiance; }
    public void setId(Long id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getStatut() { return statut; }
    public void setStatut(String statut) { this.statut = statut; }

    public LocalDateTime getDateDemande() { return dateDemande; }
    public void setDateDemande(LocalDateTime dateDemande) { this.dateDemande = dateDemande; }

    public String getJustification() { return justification; }
    public void setJustification(String justification) { this.justification = justification; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }

    public String getBeneficiaireNom() { return beneficiaireNom; }
    public void setBeneficiaireNom(String beneficiaireNom) { this.beneficiaireNom = beneficiaireNom; }

    public String getBeneficiairePrenom() { return beneficiairePrenom; }
    public void setBeneficiairePrenom(String beneficiairePrenom) { this.beneficiairePrenom = beneficiairePrenom; }

    public String getBeneficiaireRegion() { return beneficiaireRegion; }
    public void setBeneficiaireRegion(String beneficiaireRegion) { this.beneficiaireRegion = beneficiaireRegion; }

    public Long getDonId() { return donId; }
    public void setDonId(Long donId) { this.donId = donId; }

    public String getDonCategorie() { return donCategorie; }
    public void setDonCategorie(String donCategorie) { this.donCategorie = donCategorie; }

    public String getDonSousCategorie() { return donSousCategorie; }
    public void setDonSousCategorie(String donSousCategorie) { this.donSousCategorie = donSousCategorie; }

    public String getDonArticleNom() { return donArticleNom; }
    public void setDonArticleNom(String donArticleNom) { this.donArticleNom = donArticleNom; }

    public String getDonNiveauScolaire() { return donNiveauScolaire; }
    public void setDonNiveauScolaire(String donNiveauScolaire) { this.donNiveauScolaire = donNiveauScolaire; }

    public String getSousCategorie() { return sousCategorie; }
    public void setSousCategorie(String sousCategorie) { this.sousCategorie = sousCategorie; }

    public String getNiveauScolaire() { return niveauScolaire; }
    public void setNiveauScolaire(String niveauScolaire) { this.niveauScolaire = niveauScolaire; }

    public String getArticleNom() { return articleNom; }
    public void setArticleNom(String articleNom) { this.articleNom = articleNom; }
    public boolean isAlreadyRequested() { return alreadyRequested; }
    public void setAlreadyRequested(boolean alreadyRequested) { this.alreadyRequested = alreadyRequested;}
    public String getPhotoUrl() { return photoUrl; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }
}
