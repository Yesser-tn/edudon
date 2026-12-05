package com.edudon.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/**
 * A short thank-you note a beneficiary leaves to the donor once a handover is complete.
 * One per request. It is shown to the donor; it appears anonymously on the welcome page
 * only if the beneficiary agreed to it and an admin has not hidden it.
 */
@Entity
@Table(name = "remerciements")
public class Remerciement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(name = "demande_id", unique = true, nullable = false)
    private Demande demande;

    @ManyToOne
    @JoinColumn(name = "auteur_id", nullable = false)
    private User auteur;          // the beneficiary

    @ManyToOne
    @JoinColumn(name = "destinataire_id", nullable = false)
    private User destinataire;    // the donor

    @Column(length = 600, nullable = false)
    private String message;

    /** The beneficiary agreed to show it, without their name, on the welcome page. */
    private boolean publicConsent = false;

    /** Hidden from the welcome page by an admin. */
    private boolean masque = false;

    /** The donor opened it (drives the "nouveau" badge). */
    private boolean lu = false;

    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Demande getDemande() { return demande; }
    public void setDemande(Demande demande) { this.demande = demande; }
    public User getAuteur() { return auteur; }
    public void setAuteur(User auteur) { this.auteur = auteur; }
    public User getDestinataire() { return destinataire; }
    public void setDestinataire(User destinataire) { this.destinataire = destinataire; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public boolean isPublicConsent() { return publicConsent; }
    public void setPublicConsent(boolean publicConsent) { this.publicConsent = publicConsent; }
    public boolean isMasque() { return masque; }
    public void setMasque(boolean masque) { this.masque = masque; }
    public boolean isLu() { return lu; }
    public void setLu(boolean lu) { this.lu = lu; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
