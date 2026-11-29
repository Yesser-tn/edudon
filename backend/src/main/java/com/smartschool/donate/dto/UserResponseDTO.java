package com.smartschool.donate.dto;

public class UserResponseDTO {

    private Long id;
    private String nom;
    private String prenom;
    private String email;
    private String region;
    private String telephone;
    private boolean actif;
    private String role;

    public UserResponseDTO() {}

    public UserResponseDTO(Long id, String nom, String prenom,
                           String email, String region, String telephone,
                           boolean actif, String role) {
        this.id = id;
        this.nom = nom;
        this.prenom = prenom;
        this.email = email;
        this.region = region;
        this.telephone = telephone;
        this.actif = actif;
        this.role = role;
    }

    public Long getId() { return id; }
    public String getNom() { return nom; }
    public String getPrenom() { return prenom; }
    public String getEmail() { return email; }
    public String getRegion() { return region; }
    public String getTelephone() { return telephone; }
    public boolean isActif() { return actif; }
    public String getRole() { return role; }
}