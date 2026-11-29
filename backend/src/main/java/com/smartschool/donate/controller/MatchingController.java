package com.smartschool.donate.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.smartschool.donate.service.MatchingService;
import com.smartschool.donate.service.UserService;

/** Counts shown while filling a form: what is waiting on the other side. No personal data. */
@RestController
@RequestMapping("/matching")
@PreAuthorize("isAuthenticated()")
public class MatchingController {

    private final MatchingService matchingService;
    private final UserService userService;

    public MatchingController(MatchingService matchingService, UserService userService) {
        this.matchingService = matchingService;
        this.userService = userService;
    }

    /** Donor side: families currently looking for this kind of item. */
    @GetMapping("/besoins")
    public MatchingService.Count besoins(@RequestParam Long sousCategorieId,
                                         @RequestParam(required = false) String niveau,
                                         @RequestParam(required = false) String region) {
        return matchingService.openNeedsCount(sousCategorieId, niveau, region, userService.getCurrentUser());
    }

    /** Family side: items of this kind already offered. */
    @GetMapping("/dons")
    public MatchingService.Count dons(@RequestParam Long sousCategorieId,
                                      @RequestParam(required = false) String niveau) {
        return matchingService.availableDonsCount(sousCategorieId, niveau, userService.getCurrentUser());
    }
}
