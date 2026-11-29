package com.smartschool.donate.model;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "sous_categories")
public class SousCategorie {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nom;
    private String nomEn;
    private String nomAr;
    /** Display order. */
    private int position = 1000;
    /** The catch-all of its category: shown last, never used for matching. */
    private boolean autre = false;

    @ManyToOne
    @JoinColumn(name = "categorie_id")
    @JsonIgnore
    private Categorie categorie;

    public SousCategorie() {}

    public SousCategorie(String nom, Categorie categorie) {
        this.nom = nom;
        this.categorie = categorie;
    }

    public String getNomEn() { return nomEn; }
    public void setNomEn(String nomEn) { this.nomEn = nomEn; }
    public String getNomAr() { return nomAr; }
    public void setNomAr(String nomAr) { this.nomAr = nomAr; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public Long getId() { return id; }
    /** Name that makes sense on its own in public texts: "Autre" says nothing, its category does. */
    @JsonIgnore
    public String getNomPublic() { return autre ? categorie.getNom() : nom; }
    public boolean isAutre() { return autre; }
    public void setAutre(boolean autre) { this.autre = autre; }
    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }
    public Categorie getCategorie() { return categorie; }
    public void setCategorie(Categorie categorie) { this.categorie = categorie; }
}