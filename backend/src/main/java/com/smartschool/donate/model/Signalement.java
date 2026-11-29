package com.smartschool.donate.model;

import java.time.LocalDateTime;

import com.smartschool.donate.model.enums.MotifSignalement;
import com.smartschool.donate.model.enums.StatutSignalement;

import jakarta.persistence.*;

/** A member's report about a don (one per member and per don). */
@Entity
@Table(name = "signalements",
       uniqueConstraints = @UniqueConstraint(columnNames = {"don_id", "auteur_id"}))
public class Signalement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "don_id")
    private Don don;

    @ManyToOne(optional = false)
    @JoinColumn(name = "auteur_id")
    private User auteur;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MotifSignalement motif;

    @Column(length = 500)
    private String commentaire;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StatutSignalement statut = StatutSignalement.EN_ATTENTE;

    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Don getDon() { return don; }
    public void setDon(Don don) { this.don = don; }
    public User getAuteur() { return auteur; }
    public void setAuteur(User auteur) { this.auteur = auteur; }
    public MotifSignalement getMotif() { return motif; }
    public void setMotif(MotifSignalement motif) { this.motif = motif; }
    public String getCommentaire() { return commentaire; }
    public void setCommentaire(String commentaire) { this.commentaire = commentaire; }
    public StatutSignalement getStatut() { return statut; }
    public void setStatut(StatutSignalement statut) { this.statut = statut; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
