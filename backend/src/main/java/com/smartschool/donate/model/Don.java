package com.smartschool.donate.model;

import java.util.ArrayList;
import java.util.List;

import com.smartschool.donate.model.enums.StatutDon;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "dons")
public class Don {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private LocalDateTime dateDon;

    @Column(nullable = false)
    private String articleNom;

    @ManyToOne
    @JoinColumn(name = "sous_categorie_id")
    private SousCategorie sousCategorie;

    private Integer quantite;

    /** Condition of the item: NEUF, TRES_BON, BON or USAGE (null on older dons). */
    private String etat;
    private String niveauScolaire;
    private String regionDisponibilite;

    @Enumerated(EnumType.STRING)
    private StatutDon statut;

    private boolean archived = false;

    /** When both sides confirmed the handover (null until then). Survives chat deletion. */
    private LocalDateTime dateRemise;

    /** Last time the donor said "still available" (publication counts as the first time). */
    private LocalDateTime dateConfirmation;

    /** When the donor was last asked to confirm availability. */
    private LocalDateTime rappelDisponibiliteAt;

    @ManyToOne
    @JoinColumn(name = "donateur_id")
    private User donateur;

    /** All photos, cover first. */
    @OneToMany(mappedBy = "don", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    @org.hibernate.annotations.BatchSize(size = 50)
    private List<DonPhoto> photos = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        this.dateDon = LocalDateTime.now();
        this.dateConfirmation = this.dateDon;
        if (this.statut == null) {
            this.statut = StatutDon.DISPONIBLE;
        }
    }

    public Long getId() { return id; }

    public LocalDateTime getDateDon() { return dateDon; }
    public void setDateDon(LocalDateTime dateDon) { this.dateDon = dateDon; }

    public StatutDon getStatut() { return statut; }
    public void setStatut(StatutDon statut) { this.statut = statut; }

    public User getDonateur() { return donateur; }
    public void setDonateur(User donateur) { this.donateur = donateur; }

    public boolean isArchived() { return archived; }
    public void setArchived(boolean archived) { this.archived = archived; }

    public LocalDateTime getDateConfirmation() { return dateConfirmation != null ? dateConfirmation : dateDon; }
    public void setDateConfirmation(LocalDateTime dateConfirmation) { this.dateConfirmation = dateConfirmation; }
    public LocalDateTime getRappelDisponibiliteAt() { return rappelDisponibiliteAt; }
    public void setRappelDisponibiliteAt(LocalDateTime t) { this.rappelDisponibiliteAt = t; }

    // ── Freshness: listings must reflect what can really be picked up ─────────
    public static final int CONFIRM_AFTER_DAYS = 30;
    public static final int PAUSE_AFTER_DAYS = 45;

    /** Not confirmed for a month: the donor is asked whether it is still available. */
    public boolean isAConfirmer() {
        LocalDateTime c = getDateConfirmation();
        return c != null && c.isBefore(LocalDateTime.now().minusDays(CONFIRM_AFTER_DAYS));
    }

    /** Not confirmed for 45 days: hidden from families until the donor confirms. Never deleted. */
    public boolean isEnPause() {
        LocalDateTime c = getDateConfirmation();
        return c != null && c.isBefore(LocalDateTime.now().minusDays(PAUSE_AFTER_DAYS));
    }

    public LocalDateTime getDateRemise() { return dateRemise; }
    public void setDateRemise(LocalDateTime dateRemise) { this.dateRemise = dateRemise; }
    /** The cover, or null when there is no photo. */
    public String getPhotoUrl() { return photos.isEmpty() ? null : photos.get(0).getUrl(); }

    public String getArticleNom() { return articleNom; }
    public void setArticleNom(String articleNom) { this.articleNom = articleNom; }
    public SousCategorie getSousCategorie() { return sousCategorie; }
    public void setSousCategorie(SousCategorie sousCategorie) { this.sousCategorie = sousCategorie; }
    public Integer getQuantite() { return quantite; }
    public void setQuantite(Integer quantite) { this.quantite = quantite; }
    public String getEtat() { return etat; }
    public void setEtat(String etat) { this.etat = etat; }
    public String getNiveauScolaire() { return niveauScolaire; }
    public void setNiveauScolaire(String niveauScolaire) { this.niveauScolaire = niveauScolaire; }
    public String getRegionDisponibilite() { return regionDisponibilite; }
    public void setRegionDisponibilite(String regionDisponibilite) { this.regionDisponibilite = regionDisponibilite; }

    public List<DonPhoto> getPhotos() { return photos; }

    /** Photo URLs, cover first. */
    public List<String> getPhotoUrls() { return photos.stream().map(DonPhoto::getUrl).toList(); }
}