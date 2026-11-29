package com.smartschool.donate.dto;

public class DemandeRequestDTO {
    private String type;            
    private Long donId;             
    private Long sousCategorieId;  
    private String niveauScolaire; 
    private String articleNom;      
    private String justification;
    private String details;

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public Long getDonId() { return donId; }
    public void setDonId(Long donId) { this.donId = donId; }

    public Long getSousCategorieId() { return sousCategorieId; }
    public void setSousCategorieId(Long sousCategorieId) { this.sousCategorieId = sousCategorieId; }

    public String getNiveauScolaire() { return niveauScolaire; }
    public void setNiveauScolaire(String niveauScolaire) { this.niveauScolaire = niveauScolaire; }

    public String getArticleNom() { return articleNom; }
    public void setArticleNom(String articleNom) { this.articleNom = articleNom; }

    public String getJustification() { return justification; }
    public void setJustification(String justification) { this.justification = justification; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }
}
