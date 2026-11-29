package com.smartschool.donate.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) // Utilisation de l'auto-incrémentation pour l'ID
    private Long id;
    @JsonIgnore
    private String telephone;
    private String nom;
    private String prenom;
    @JsonIgnore
    private LocalDateTime lastNameUpdate;
    @Column(unique = true)
    @JsonIgnore
    private String email;

    @Column(nullable = false)
    private boolean deleted = false;

    @JsonIgnore
    private String password;

    private String region;
    private boolean actif;
    private boolean isVerified = false;
    @JsonIgnore
    private String resetToken;
    @JsonIgnore
    private java.time.LocalDateTime resetTokenExpiry;
    private java.time.LocalDateTime createdAt;
    private boolean archived = false;

    /** "fr" or "ar". Changed only by UserRepository.updateLangue, so that saving a user read
        earlier in another request never puts the old value back. */
    @JsonIgnore
    @Column(nullable = false, length = 2, updatable = false)
    private String langue = "fr";

    /** Written in every session; raised by UserRepository.endSessions. */
    @JsonIgnore
    @Column(nullable = false, updatable = false)
    private int tokenVersion = 0;
    private LocalDateTime lastSeen;
    @JsonIgnore
    private LocalDate dateNaissance;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "role_id")
    private Role role;

    public User() {}

    public User(String nom, String prenom, String email, String password, String region, Role role) {
        this.nom = nom;
        this.prenom = prenom;
        this.email = email;
        this.password = password;
        this.region = region;
        this.role = role;
        this.actif = true;
    }


    @PrePersist
    public void prePersist() {
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }

    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }

    public String getPrenom() { return prenom; }
    public void setPrenom(String prenom) { this.prenom = prenom; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getRegion() { return region; }
    public void setRegion(String region) { this.region = region; }

    public boolean isActif() { return actif; }
    public void setActif(boolean actif) { this.actif = actif; }

    public boolean isVerified() { return isVerified; }
    public void setVerified(boolean isVerified) { this.isVerified = isVerified; }



    public String getResetToken() { return resetToken; }
    public void setResetToken(String resetToken) { this.resetToken = resetToken; }

    public java.time.LocalDateTime getResetTokenExpiry() { return resetTokenExpiry; }
    public void setResetTokenExpiry(java.time.LocalDateTime resetTokenExpiry) { this.resetTokenExpiry = resetTokenExpiry; }

    public java.time.LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(java.time.LocalDateTime createdAt) { this.createdAt = createdAt; }

    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public String getTelephone() { return telephone; }
    public void setTelephone(String telephone) { this.telephone = telephone; }
    public LocalDateTime getLastNameUpdate() { return lastNameUpdate; }
    public void setLastNameUpdate(LocalDateTime lastNameUpdate) { this.lastNameUpdate = lastNameUpdate; }

    public int getTokenVersion() { return tokenVersion; }
    public void setTokenVersion(int tokenVersion) { this.tokenVersion = tokenVersion; }
    public String getLangue() { return langue; }
    public void setLangue(String langue) { this.langue = langue; }

    public boolean isArchived() { return archived; }
    public void setArchived(boolean archived) { this.archived = archived; }

    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    public LocalDateTime getLastSeen() {
        return lastSeen;
    }

    public void setLastSeen(LocalDateTime lastSeen) {
        this.lastSeen = lastSeen;
    }
    public LocalDate getDateNaissance() {
        return dateNaissance;
    }

    public void setDateNaissance(LocalDate dateNaissance) {
        this.dateNaissance = dateNaissance;}
    
}