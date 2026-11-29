package com.smartschool.donate.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class UserProfileDTO {
    private String nom;
    private String prenom;
    private String email;
    private String telephone;
    private String region;
    private LocalDateTime createdAt;
    private LocalDate dateNaissance;
    private Long id;
    public UserProfileDTO() {}
    public UserProfileDTO(String nom, String prenom, String email, String telephone, String region,Long id, LocalDateTime createdAt, LocalDate dateNaissance) {
        this.nom = nom;
        this.prenom = prenom;
        this.email = email;
        this.telephone = telephone;
        this.region = region;
        this.id = id;
        this.createdAt = createdAt;
        this.dateNaissance = dateNaissance;
    }
    public LocalDateTime getCreatedAt() {
    return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
    public String getNom() { return nom; }
    public String getPrenom() { return prenom; }
    public String getEmail() { return email; }
    public String getTelephone() { return telephone; }
    public String getRegion() { return region; }

    public void setNom(String nom) { this.nom = nom; }
    public void setPrenom(String prenom) { this.prenom = prenom; }
    public void setEmail(String email) { this.email = email; }
    public void setTelephone(String telephone) { this.telephone = telephone; }
    public void setRegion(String region) { this.region = region; } 
    public Long getId() {
        return id;
    }
    public void setId(Long id) {
        this.id = id;
    }
    public LocalDate getDateNaissance() {
        return dateNaissance;
    }
    public void setDateNaissance(LocalDate dateNaissance) {
        this.dateNaissance = dateNaissance;
    }
    
}