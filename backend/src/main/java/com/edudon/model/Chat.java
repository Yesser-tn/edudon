package com.edudon.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@jakarta.persistence.Table(name = "chats")
public class Chat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(unique = true)
    private Demande demande;

    @ManyToOne
    private User donateur;

    @ManyToOne
    private User beneficiaire;

    private boolean donateurConfirmed = false;
    private boolean beneficiaireConfirmed = false;

    private boolean archived = false;

    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime firstConfirmationAt;
    private LocalDateTime completedAt;
    private boolean hiddenForDonateur = false;

    private boolean hiddenForBeneficiaire = false;

    // Read position of each side: messages sent after it are unread for that side.
    private LocalDateTime donateurLuJusqua;
    private LocalDateTime beneficiaireLuJusqua;
    // Last "you have an unread message" email sent to each side (one per new batch).
    private LocalDateTime donateurRappelAt;
    private LocalDateTime beneficiaireRappelAt;

    // Handover follow-up: when the donor accepted, and which reminders were sent (once each).
    private LocalDateTime acceptedAt;
    private LocalDateTime relanceRemiseAt;
    private LocalDateTime liberationProposeeAt;
    private LocalDateTime relanceConfirmationAt;

    // Positions each side chose to share to plan the handover (null = not shared).
    // Cleared automatically once the handover is complete.
    private Double donateurLat;
    private Double donateurLng;
    private LocalDateTime donateurPositionAt;
    private Double beneficiaireLat;
    private Double beneficiaireLng;
    private LocalDateTime beneficiairePositionAt;

    public Long getId() { return id; }

    public Demande getDemande() { return demande; }
    public void setDemande(Demande demande) { this.demande = demande; }

    public User getDonateur() { return donateur; }
    public void setDonateur(User donateur) { this.donateur = donateur; }

    public User getBeneficiaire() { return beneficiaire; }
    public void setBeneficiaire(User beneficiaire) { this.beneficiaire = beneficiaire; }

    public boolean isDonateurConfirmed() { return donateurConfirmed; }
    public void setDonateurConfirmed(boolean donateurConfirmed) { this.donateurConfirmed = donateurConfirmed; }

    public boolean isBeneficiaireConfirmed() { return beneficiaireConfirmed; }
    public void setBeneficiaireConfirmed(boolean beneficiaireConfirmed) { this.beneficiaireConfirmed = beneficiaireConfirmed; }

    public boolean isArchived() { return archived; }
    public void setArchived(boolean archived) { this.archived = archived; }

    public LocalDateTime getCreatedAt() { return createdAt; }

    public LocalDateTime getFirstConfirmationAt() { return firstConfirmationAt; }
    public void setFirstConfirmationAt(LocalDateTime firstConfirmationAt) { this.firstConfirmationAt = firstConfirmationAt; }

    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }

    public boolean isHiddenForDonateur() { return hiddenForDonateur; }
    public void setHiddenForDonateur(boolean hiddenForDonateur) { this.hiddenForDonateur = hiddenForDonateur; }

    public boolean isHiddenForBeneficiaire() { return hiddenForBeneficiaire; }
    public void setHiddenForBeneficiaire(boolean hiddenForBeneficiaire) { this.hiddenForBeneficiaire = hiddenForBeneficiaire; }

    public LocalDateTime getDonateurLuJusqua() { return donateurLuJusqua; }
    public void setDonateurLuJusqua(LocalDateTime t) { this.donateurLuJusqua = t; }
    public LocalDateTime getBeneficiaireLuJusqua() { return beneficiaireLuJusqua; }
    public void setBeneficiaireLuJusqua(LocalDateTime t) { this.beneficiaireLuJusqua = t; }
    public LocalDateTime getDonateurRappelAt() { return donateurRappelAt; }
    public void setDonateurRappelAt(LocalDateTime t) { this.donateurRappelAt = t; }
    public LocalDateTime getBeneficiaireRappelAt() { return beneficiaireRappelAt; }
    public void setBeneficiaireRappelAt(LocalDateTime t) { this.beneficiaireRappelAt = t; }

    /** Read position of this participant. */
    public LocalDateTime luJusquaPour(User u) {
        return isDonateurSide(u) ? donateurLuJusqua : beneficiaireLuJusqua;
    }

    /** Read position of the other participant. */
    public LocalDateTime luJusquaAutre(User u) {
        return isDonateurSide(u) ? beneficiaireLuJusqua : donateurLuJusqua;
    }

    public void marquerLu(User u, LocalDateTime t) {
        if (isDonateurSide(u)) donateurLuJusqua = t; else beneficiaireLuJusqua = t;
    }

    private boolean isDonateurSide(User u) {
        return donateur != null && u != null && donateur.getId().equals(u.getId());
    }

    public Double getDonateurLat() { return donateurLat; }
    public Double getDonateurLng() { return donateurLng; }
    public LocalDateTime getDonateurPositionAt() { return donateurPositionAt; }
    public Double getBeneficiaireLat() { return beneficiaireLat; }
    public Double getBeneficiaireLng() { return beneficiaireLng; }
    public LocalDateTime getBeneficiairePositionAt() { return beneficiairePositionAt; }

    public void setDonateurPosition(Double lat, Double lng) {
        this.donateurLat = lat;
        this.donateurLng = lng;
        this.donateurPositionAt = lat == null ? null : LocalDateTime.now();
    }

    public void setBeneficiairePosition(Double lat, Double lng) {
        this.beneficiaireLat = lat;
        this.beneficiaireLng = lng;
        this.beneficiairePositionAt = lat == null ? null : LocalDateTime.now();
    }

    public void clearPositions() {
        setDonateurPosition(null, null);
        setBeneficiairePosition(null, null);
    }

    public LocalDateTime getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(LocalDateTime t) { this.acceptedAt = t; }
    public LocalDateTime getRelanceRemiseAt() { return relanceRemiseAt; }
    public void setRelanceRemiseAt(LocalDateTime t) { this.relanceRemiseAt = t; }
    public LocalDateTime getLiberationProposeeAt() { return liberationProposeeAt; }
    public void setLiberationProposeeAt(LocalDateTime t) { this.liberationProposeeAt = t; }
    public LocalDateTime getRelanceConfirmationAt() { return relanceConfirmationAt; }
    public void setRelanceConfirmationAt(LocalDateTime t) { this.relanceConfirmationAt = t; }
}
