package com.smartschool.donate.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import com.smartschool.donate.dto.ImpactDTO;
import com.smartschool.donate.dto.RemerciementDTO;
import com.smartschool.donate.model.Categorie;
import com.smartschool.donate.repository.CategorieRepository;
import com.smartschool.donate.service.ImpactService;
import com.smartschool.donate.service.RemerciementService;

/** Endpoints readable without an account (welcome page). Everything here is anonymous. */
@RestController
@RequestMapping("/public")
public class PublicController {

    private final ImpactService impactService;
    private final RemerciementService remerciementService;
    private final CategorieRepository categorieRepository;

    public PublicController(ImpactService impactService, RemerciementService remerciementService,
                            CategorieRepository categorieRepository) {
        this.impactService = impactService;
        this.remerciementService = remerciementService;
        this.categorieRepository = categorieRepository;
    }

    @GetMapping("/impact")
    public ImpactDTO impact() {
        return impactService.getImpact();
    }

    /** Category names in every language, so any page can show them translated. */
    @GetMapping("/categories")
    public List<Categorie> categories() {
        return categorieRepository.findAllByOrderByPositionAscIdAsc();
    }

    /** Thank-you notes families chose to share, without their names. */
    @GetMapping("/remerciements")
    public List<RemerciementDTO.PublicView> remerciements() {
        return remerciementService.publicWall();
    }
}
