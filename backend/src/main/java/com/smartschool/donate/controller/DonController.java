package com.smartschool.donate.controller;

import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.smartschool.donate.dto.DonMaterielRequestDTO;
import com.smartschool.donate.dto.DonMaterielUpdateDTO;
import com.smartschool.donate.dto.DonResponseDTO;
import com.smartschool.donate.model.Categorie;
import com.smartschool.donate.service.DonService;

@RestController
@RequestMapping("/dons")
public class DonController {

    private final DonService donService;

    public DonController(DonService donService) {
        this.donService = donService;
    }

    @PreAuthorize("hasAuthority('DONATEUR')")
    @PostMapping(value = "/materiel", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DonResponseDTO addDonMateriel(
        @RequestPart("don") DonMaterielRequestDTO request,
        @RequestPart(value = "photos", required = false) List<MultipartFile> photos,
        @RequestPart(value = "photo", required = false) MultipartFile photo) {
        return donService.addDonMateriel(request, merge(photos, photo));
    }

    @PreAuthorize("hasAuthority('DONATEUR')")
    @GetMapping("/mes-dons")
    public List<DonResponseDTO> getMesDons() {
        return donService.getMesDons();
    }
    @GetMapping("/mes-dons-materiel")
    @PreAuthorize("hasAuthority('DONATEUR')")
    public List<DonResponseDTO> getMesDonsMateriel() {
        return donService.getMesDonsMateriel();
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @GetMapping
    public List<DonResponseDTO> getAllDons() {
        return donService.getAllDons();
    }
    

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/{id}/valider")
    public DonResponseDTO validerDon(@PathVariable Long id) {
        return donService.validerDon(id);
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/{id}/rejeter")
    public DonResponseDTO rejeterDon(@PathVariable Long id) {
        return donService.rejeterDon(id);
    }
    @PreAuthorize("hasAnyAuthority('DONATEUR', 'BENEFICIAIRE')")
    @GetMapping("/categories")
    public List<Categorie> getCategories() {
        return donService.getCategories();
    }

   @PreAuthorize("hasAuthority('BENEFICIAIRE')")
   @GetMapping("/disponibles")
    public List<DonResponseDTO> getAvailableDons() {
        return donService.getAvailableDons();
    }

 

    @PreAuthorize("hasAuthority('DONATEUR')")
    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DonResponseDTO updateDon(
            @PathVariable Long id,
            @RequestPart("don") DonMaterielUpdateDTO request,
            @RequestPart(value = "photos", required = false) List<MultipartFile> photos,
            @RequestPart(value = "photo", required = false) MultipartFile photo) {
        return donService.updateDon(id, request, merge(photos, photo));
    }

    @PutMapping("/{id}/archive")
    @PreAuthorize("hasAnyAuthority('DONATEUR', 'ADMIN')")
    public ResponseEntity<?> archiveDon(@PathVariable Long id) {
        donService.archiveDon(id);
        return ResponseEntity.ok("Don archivé avec succès");
    }
    /** "Toujours disponible": keeps the don online (or brings it back after a pause). */
    @PreAuthorize("hasAuthority('DONATEUR')")
    @PutMapping("/{id}/toujours-disponible")
    public DonResponseDTO confirmerDisponible(@PathVariable Long id) {
        return donService.confirmerDisponible(id);
    }

    @PreAuthorize("hasAuthority('BENEFICIAIRE')")
    @GetMapping("/disponibles/filter")
    public List<DonResponseDTO> getFilteredDons(
        @RequestParam(required = false) Long categorie,
        @RequestParam(required = false) String search
    ) {
        return donService.getAvailableDonsFiltered( categorie, search);
    }

    /** Accepts both the new "photos" (several files) and the older single "photo" part. */
    private static List<MultipartFile> merge(List<MultipartFile> photos, MultipartFile photo) {
        List<MultipartFile> all = new java.util.ArrayList<>();
        if (photos != null) all.addAll(photos);
        if (photo != null) all.add(photo);
        return all;
    }
}
