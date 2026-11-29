package com.smartschool.donate.dto;

import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.enums.StatutDon;
import java.time.LocalDateTime;

public class DonResponseDTO {

    private Long id;
    private LocalDateTime dateDon;
    private StatutDon statut;
    private String donateurNom;
    private String donateurPrenom;
    private String type;
    private Long donateurId;
    private String etat;
    private java.time.LocalDateTime dateConfirmation;
    /** For the donor: please confirm it is still available. */
    private boolean aConfirmer;
    /** For the donor: hidden from families until confirmed. */
    private boolean enPause;
    /** Donor's track record; filled only when a family browses dons. */
    private ConfianceDTO donateurConfiance;

    // materiel fields
    private Integer quantite;
    private String regionDisponibilite;
    private String sousCategorie;
    private String categorie;
    private String photoUrl;
    private java.util.List<String> photos = new java.util.ArrayList<>();
    private String demandeStatut;
    private boolean canRequest;
    private int rejectedCount;

    private String articleNom;
    private String niveauScolaire;
    private boolean alreadyRequested;

    public boolean isAlreadyRequested() { return alreadyRequested; }
    public void setAlreadyRequested(boolean alreadyRequested) { this.alreadyRequested = alreadyRequested; }

    public String getArticleNom() { return articleNom; }
    public void setArticleNom(String articleNom) { this.articleNom = articleNom; }
    public String getNiveauScolaire() { return niveauScolaire; }
    public void setNiveauScolaire(String niveauScolaire) { this.niveauScolaire = niveauScolaire; }

    public java.util.List<String> getPhotos() { return photos; }
    public void setPhotos(java.util.List<String> photos) { this.photos = photos; }

    public String getPhotoUrl() { return photoUrl; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }

    public DonResponseDTO() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LocalDateTime getDateDon() { return dateDon; }
    public void setDateDon(LocalDateTime dateDon) { this.dateDon = dateDon; }

    public StatutDon getStatut() { return statut; }
    public void setStatut(StatutDon statut) { this.statut = statut; }

    public String getDonateurNom() { return donateurNom; }
    public void setDonateurNom(String donateurNom) { this.donateurNom = donateurNom; }

    public String getDonateurPrenom() { return donateurPrenom; }
    public void setDonateurPrenom(String donateurPrenom) { this.donateurPrenom = donateurPrenom; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public Integer getQuantite() { return quantite; }
    public void setQuantite(Integer quantite) { this.quantite = quantite; }

    public String getRegionDisponibilite() { return regionDisponibilite; }
    public void setRegionDisponibilite(String regionDisponibilite) {
        this.regionDisponibilite = regionDisponibilite;
    }

    public String getSousCategorie() { return sousCategorie; }
    public void setSousCategorie(String sousCategorie) { this.sousCategorie = sousCategorie; }

    public String getCategorie() { return categorie; }
    public void setCategorie(String categorie) { this.categorie = categorie; }

    public Long getDonateurId() { return donateurId; }
    public String getEtat() { return etat; }
    public void setEtat(String etat) { this.etat = etat; }
    public java.time.LocalDateTime getDateConfirmation() { return dateConfirmation; }
    public void setDateConfirmation(java.time.LocalDateTime d) { this.dateConfirmation = d; }
    public boolean isaConfirmer() { return aConfirmer; }
    public void setaConfirmer(boolean v) { this.aConfirmer = v; }
    public boolean isEnPause() { return enPause; }
    public void setEnPause(boolean v) { this.enPause = v; }
    public ConfianceDTO getDonateurConfiance() { return donateurConfiance; }
    public void setDonateurConfiance(ConfianceDTO donateurConfiance) { this.donateurConfiance = donateurConfiance; }
    public void setDonateurId(Long donateurId) { this.donateurId = donateurId; }

    public String getDemandeStatut() { return demandeStatut; }
    public void setDemandeStatut(String demandeStatut) { this.demandeStatut = demandeStatut; }
    public boolean isCanRequest() { return canRequest; }
    public void setCanRequest(boolean canRequest) { this.canRequest = canRequest; }
    public int getRejectedCount() { return rejectedCount; }
    public void setRejectedCount(int rejectedCount) { this.rejectedCount = rejectedCount;}
}