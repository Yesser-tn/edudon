package com.smartschool.donate.controller;

import com.smartschool.donate.dto.DemandeRequestDTO;
import com.smartschool.donate.dto.DemandeResponseDTO;
import com.smartschool.donate.dto.DonWithDemandesDTO;
import com.smartschool.donate.service.DemandeService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/demandes")
public class DemandeController {

    private final DemandeService demandeService;

    public DemandeController(DemandeService demandeService) {
        this.demandeService = demandeService;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('BENEFICIAIRE')")
    public DemandeResponseDTO createDemande(@RequestBody DemandeRequestDTO request) {
        return demandeService.createDemande(request);
    }

    @GetMapping("/mes-demandes")
    @PreAuthorize("hasAuthority('BENEFICIAIRE')")
    public List<DemandeResponseDTO> getMesDemandes() {
        return demandeService.getMesDemandes();
    }

    @PutMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('BENEFICIAIRE')")
    public void cancelDemande(@PathVariable Long id) {
        demandeService.cancelDemande(id);
    }

    @GetMapping("/received")
    @PreAuthorize("hasAuthority('DONATEUR')")
    public List<DonWithDemandesDTO> getDemandesReceived() {
        return demandeService.getDemandesGroupedByDon();
    }

    @GetMapping("/received/count")
    @PreAuthorize("hasAuthority('DONATEUR')")
    public long getPendingCount() {
        return demandeService.getPendingCount();
    }

    @GetMapping("/libres")
    @PreAuthorize("hasAuthority('DONATEUR')")
    public List<DemandeResponseDTO> getDemandesLibres() {
        return demandeService.getDemandesLibres();
    }

    @PutMapping("/{id}/accept")
    @PreAuthorize("hasAuthority('DONATEUR')")
    public DemandeResponseDTO acceptDemande(@PathVariable Long id) {
        return demandeService.acceptDemande(id);
    }

    @PutMapping("/{id}/reject")
    @PreAuthorize("hasAuthority('DONATEUR')")
    public DemandeResponseDTO rejectDemande(@PathVariable Long id) {
        return demandeService.rejectDemande(id);
    }

    @GetMapping
    @PreAuthorize("hasAuthority('ADMIN')")
    public List<DemandeResponseDTO> getAllDemandes() {
        return demandeService.getAllDemandes();
    }

    @PutMapping("/{id}/archive")
    @PreAuthorize("hasAuthority('ADMIN')")
    public void archiveDemande(@PathVariable Long id) {
        demandeService.archiveDemande(id);
    }
}
