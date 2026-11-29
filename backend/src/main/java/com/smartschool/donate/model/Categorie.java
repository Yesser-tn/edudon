package com.smartschool.donate.model;

import java.util.List;
import jakarta.persistence.*;

@Entity
@Table(name = "categories")
public class Categorie {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nom;
    private String nomEn;
    private String nomAr;
    /** Display order. */
    private int position = 1000;

    @OneToMany(mappedBy = "categorie")
    @jakarta.persistence.OrderBy("autre, position, id")
    private List<SousCategorie> sousCategories = new java.util.ArrayList<>();

    public Categorie() {}

    public Categorie(String nom) {
        this.nom = nom;
    }

    public String getNomEn() { return nomEn; }
    public void setNomEn(String nomEn) { this.nomEn = nomEn; }
    public String getNomAr() { return nomAr; }
    public void setNomAr(String nomAr) { this.nomAr = nomAr; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public Long getId() { return id; }
    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }
    public List<SousCategorie> getSousCategories() { return sousCategories; }
    public void setSousCategories(List<SousCategorie> sousCategories) {
        this.sousCategories = sousCategories;
    }
}   