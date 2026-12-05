package com.edudon.model;

import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.TypeDemande;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "demandes")
public class Demande {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    private TypeDemande type;

    @Enumerated(EnumType.STRING)
    private StatutDemande statut;

    @Column(length = 2000)
    private String justification;
    @Column(length = 2000)
    private String details;
    private String niveauScolaire;
    private String articleNom;
    private boolean archived = false;
    private LocalDateTime dateDemande;

    /** Last time this general need was told about a matching new don (limits alerts to one a day). */
    private LocalDateTime derniereAlerte;
    /** Closed only because the item went to someone else: reopened if that handover is cancelled. */
    private boolean fermeeParAttribution = false;

    @ManyToOne
    @JoinColumn(name = "beneficiaire_id")
    private User beneficiaire;

    @ManyToOne
    @JoinColumn(name = "don_id", nullable = true)
    private Don don;

    @ManyToOne
    @JoinColumn(name = "sous_categorie_id", nullable = true)
    private SousCategorie sousCategorie;

    @PrePersist
    public void prePersist() {
        this.dateDemande = LocalDateTime.now();
        if (this.statut == null) {
            this.statut = StatutDemande.EN_ATTENTE;
        }
    }

    public Demande() {}

    // Getters and Setters
    public Long getId() { return id; }

    public TypeDemande getType() { return type; }
    public void setType(TypeDemande type) { this.type = type; }

    public StatutDemande getStatut() { return statut; }
    public void setStatut(StatutDemande statut) { this.statut = statut; }

    public String getJustification() { return justification; }
    public void setJustification(String justification) { this.justification = justification; }

    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }

    public String getNiveauScolaire() { return niveauScolaire; }
    public void setNiveauScolaire(String niveauScolaire) { this.niveauScolaire = niveauScolaire; }

    public String getArticleNom() { return articleNom; }
    public void setArticleNom(String articleNom) { this.articleNom = articleNom; }

    public boolean isArchived() { return archived; }
    public void setArchived(boolean archived) { this.archived = archived; }

    public LocalDateTime getDateDemande() { return dateDemande; }
    public void setDateDemande(LocalDateTime dateDemande) { this.dateDemande = dateDemande; }

    public LocalDateTime getDerniereAlerte() { return derniereAlerte; }
    public void setDerniereAlerte(LocalDateTime derniereAlerte) { this.derniereAlerte = derniereAlerte; }
    public boolean isFermeeParAttribution() { return fermeeParAttribution; }
    public void setFermeeParAttribution(boolean v) { this.fermeeParAttribution = v; }
    public User getBeneficiaire() { return beneficiaire; }
    public void setBeneficiaire(User beneficiaire) { this.beneficiaire = beneficiaire; }

    public Don getDon() { return don; }
    public void setDon(Don don) { this.don = don; }

    public SousCategorie getSousCategorie() { return sousCategorie; }
    public void setSousCategorie(SousCategorie sousCategorie) { this.sousCategorie = sousCategorie; }
}
