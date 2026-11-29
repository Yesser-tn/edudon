package com.smartschool.donate.controller;

import java.util.HashSet;
import java.util.List;
import java.util.function.Supplier;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.smartschool.donate.model.Categorie;
import com.smartschool.donate.model.SousCategorie;
import com.smartschool.donate.repository.CategorieRepository;
import com.smartschool.donate.repository.SousCategorieRepository;
import com.smartschool.donate.service.InputValidator;

/** Categories and subcategories. Reading is for members, every change is for the admin. */
@RestController
@RequestMapping("/categories")
public class CategorieController {

    /** Names in the three languages; only French is required. */
    public record Noms(String nom, String nomEn, String nomAr) {}

    private static final String EXISTS = "Cet élément existe déjà.";
    private static final String IN_USE =
        "Impossible de supprimer : des dons ou des demandes utilisent encore cet élément.";

    private final CategorieRepository categorieRepository;
    private final SousCategorieRepository sousCategorieRepository;

    public CategorieController(CategorieRepository categorieRepository,
                               SousCategorieRepository sousCategorieRepository) {
        this.categorieRepository = categorieRepository;
        this.sousCategorieRepository = sousCategorieRepository;
    }

    @GetMapping
    public List<Categorie> getAllCategories() {
        return categorieRepository.findAllByOrderByPositionAscIdAsc();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('ADMIN')")
    @Transactional
    public Categorie addCategory(@RequestBody Noms body) {
        // Build a fresh entity so a client can't overwrite an existing row by sending an id.
        Categorie c = new Categorie(nom(body));
        c.setNomEn(optional(body.nomEn()));
        c.setNomAr(optional(body.nomAr()));
        c.setPosition(categorieRepository.findAll().stream().mapToInt(Categorie::getPosition).max().orElse(0) + 1);
        Categorie saved = orConflict(EXISTS, () -> categorieRepository.saveAndFlush(c));
        SousCategorie autre = new SousCategorie("Autre", saved);
        autre.setNomEn("Other");
        autre.setNomAr("أخرى");
        autre.setAutre(true);
        sousCategorieRepository.save(autre);
        return saved;
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('ADMIN')")
    public Categorie updateCategory(@PathVariable Long id, @RequestBody Noms body) {
        Categorie c = find(id);
        c.setNom(nom(body));
        c.setNomEn(optional(body.nomEn()));
        c.setNomAr(optional(body.nomAr()));
        return orConflict(EXISTS, () -> categorieRepository.saveAndFlush(c));
    }

    /** The ids of every category, in the order they should be shown. */
    @PutMapping("/ordre")
    @PreAuthorize("hasAuthority('ADMIN')")
    @Transactional
    public void reorderCategories(@RequestBody List<Long> ids) {
        List<Categorie> all = categorieRepository.findAll();
        checkSameIds(ids, all.stream().map(Categorie::getId).toList());
        all.forEach(c -> c.setPosition(ids.indexOf(c.getId()) + 1));
        categorieRepository.saveAll(all);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('ADMIN')")
    @Transactional
    public void deleteCategory(@PathVariable Long id) {
        Categorie categorie = find(id);
        orConflict(IN_USE, () -> {
            sousCategorieRepository.deleteAll(categorie.getSousCategories());
            sousCategorieRepository.flush();
            categorieRepository.delete(categorie);
            categorieRepository.flush();
            return null;
        });
    }

    @PostMapping("/{id}/sous-categories")
    @PreAuthorize("hasAuthority('ADMIN')")
    public SousCategorie addSousCategorie(@PathVariable Long id, @RequestBody Noms body) {
        Categorie categorie = find(id);
        SousCategorie s = new SousCategorie(nom(body), categorie);
        s.setNomEn(optional(body.nomEn()));
        s.setNomAr(optional(body.nomAr()));
        s.setPosition(categorie.getSousCategories().stream().filter(x -> !x.isAutre())
            .mapToInt(SousCategorie::getPosition).max().orElse(0) + 1);
        return orConflict(EXISTS, () -> sousCategorieRepository.saveAndFlush(s));
    }

    @PutMapping("/sous-categories/{id}")
    @PreAuthorize("hasAuthority('ADMIN')")
    public SousCategorie updateSousCategorie(@PathVariable Long id, @RequestBody Noms body) {
        SousCategorie s = findSous(id);
        s.setNom(nom(body));
        s.setNomEn(optional(body.nomEn()));
        s.setNomAr(optional(body.nomAr()));
        return orConflict(EXISTS, () -> sousCategorieRepository.saveAndFlush(s));
    }

    /** The ids of the category's subcategories in display order ("Autre" always stays last). */
    @PutMapping("/{id}/sous-categories/ordre")
    @PreAuthorize("hasAuthority('ADMIN')")
    @Transactional
    public void reorderSousCategories(@PathVariable Long id, @RequestBody List<Long> ids) {
        List<SousCategorie> all = find(id).getSousCategories().stream().filter(s -> !s.isAutre()).toList();
        checkSameIds(ids, all.stream().map(SousCategorie::getId).toList());
        all.forEach(s -> s.setPosition(ids.indexOf(s.getId()) + 1));
        sousCategorieRepository.saveAll(all);
    }

    @DeleteMapping("/sous-categories/{id}")
    @PreAuthorize("hasAuthority('ADMIN')")
    public void deleteSousCategorie(@PathVariable Long id) {
        if (findSous(id).isAutre()) {
            throw InputValidator.bad("« Autre » doit rester disponible dans chaque catégorie.");
        }
        orConflict(IN_USE, () -> {
            sousCategorieRepository.deleteById(id);
            sousCategorieRepository.flush();
            return null;
        });
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private Categorie find(Long id) {
        return categorieRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Catégorie introuvable"));
    }

    private SousCategorie findSous(Long id) {
        return sousCategorieRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sous-catégorie introuvable"));
    }

    private static String nom(Noms body) {
        return InputValidator.required(body == null ? null : body.nom(), "Le nom", 100);
    }

    private static String optional(String value) {
        String v = InputValidator.optional(value, "La traduction", 100);
        return v == null || v.isBlank() ? null : v;
    }

    private static void checkSameIds(List<Long> given, List<Long> expected) {
        if (given == null || given.size() != expected.size() || !new HashSet<>(given).equals(new HashSet<>(expected))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La liste a changé entre-temps. Rechargez la page.");
        }
    }

    private static <T> T orConflict(String message, Supplier<T> action) {
        try {
            return action.get();
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, message);
        }
    }
}
