package com.smartschool.donate.controller;

import java.util.List;
import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.smartschool.donate.dto.RemerciementDTO;
import com.smartschool.donate.service.RemerciementService;
import com.smartschool.donate.service.UserService;

@RestController
@RequestMapping("/remerciements")
public class RemerciementController {

    private final RemerciementService service;
    private final UserService userService;

    public RemerciementController(RemerciementService service, UserService userService) {
        this.service = service;
        this.userService = userService;
    }

    /** A family thanks the donor of a completed handover. */
    @PreAuthorize("isAuthenticated()")
    @PostMapping
    public RemerciementDTO.View create(@RequestBody RemerciementDTO.Request request) {
        return service.create(userService.getCurrentUser(), request);
    }

    /** Notes the current donor received, newest first. */
    @PreAuthorize("isAuthenticated()")
    @GetMapping("/recus")
    public List<RemerciementDTO.View> received() {
        return service.received(userService.getCurrentUser());
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping("/recus/count")
    public Map<String, Long> unreadCount() {
        return Map.of("nonLus", service.countUnread(userService.getCurrentUser()));
    }

    @PreAuthorize("isAuthenticated()")
    @PutMapping("/recus/lus")
    public void markRead() {
        service.markAllRead(userService.getCurrentUser());
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @GetMapping
    public List<RemerciementDTO.AdminView> all() {
        return service.all();
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/{id}/masquer")
    public RemerciementDTO.AdminView masquer(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean masque) {
        return service.setMasque(id, masque);
    }
}
