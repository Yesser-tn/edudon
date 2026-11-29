package com.smartschool.donate.dto;

public class DonMaterielRequestDTO {

    private Integer quantite;
    private String regionDisponibilite;
    private Long sousCategorieId;
    private String niveauScolaire;
    private String articleNom;
    /** Optional: id of a general request ("besoin") this don answers. */
    private Long besoinId;

    /** NEUF, TRES_BON, BON or USAGE. */
    private String etat;
    public String getEtat() { return etat; }
    public void setEtat(String etat) { this.etat = etat; }

    public Long getBesoinId() { return besoinId; }
    public void setBesoinId(Long besoinId) { this.besoinId = besoinId; }
    
    public Integer getQuantite() { return quantite; }
    public void setQuantite(Integer quantite) { this.quantite = quantite; }

    public String getRegionDisponibilite() { return regionDisponibilite; }
    public void setRegionDisponibilite(String regionDisponibilite) {
        this.regionDisponibilite = regionDisponibilite;
    }

    public Long getSousCategorieId() { return sousCategorieId; }
    public void setSousCategorieId(Long sousCategorieId) {
        this.sousCategorieId = sousCategorieId;
    }

    public String getNiveauScolaire() { return niveauScolaire; }
    public void setNiveauScolaire(String niveauScolaire) { this.niveauScolaire = niveauScolaire; }

    public String getArticleNom() { return articleNom; }
    public void setArticleNom(String articleNom) { this.articleNom = articleNom; }
}