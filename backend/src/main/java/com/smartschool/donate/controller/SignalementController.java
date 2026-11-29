package com.smartschool.donate.controller;

import java.util.List;
import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.smartschool.donate.dto.SignalementGroupDTO;
import com.smartschool.donate.dto.SignalementRequestDTO;
import com.smartschool.donate.service.SignalementService;

@RestController
public class SignalementController {

    private final SignalementService signalementService;

    public SignalementController(SignalementService signalementService) {
        this.signalementService = signalementService;
    }

    /** Any logged-in member except the donor can report a don once. */
    @PreAuthorize("isAuthenticated()")
    @PostMapping("/dons/{id}/signaler")
    public Map<String, String> signaler(@PathVariable Long id, @RequestBody SignalementRequestDTO request) {
        signalementService.signaler(id, request);
        return Map.of("message", "Merci pour votre signalement. Notre équipe va le vérifier.");
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @GetMapping("/signalements")
    public List<SignalementGroupDTO> list() {
        return signalementService.listOpen();
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @GetMapping("/signalements/count")
    public long count() {
        return signalementService.countOpen();
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/signalements/don/{donId}/conserver")
    public void conserver(@PathVariable Long donId) {
        signalementService.conserver(donId);
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/signalements/don/{donId}/retirer")
    public void retirer(@PathVariable Long donId) {
        signalementService.retirer(donId);
    }
}
