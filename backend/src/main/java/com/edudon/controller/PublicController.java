package com.edudon.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import com.edudon.dto.ImpactDTO;
import com.edudon.dto.RemerciementDTO;
import com.edudon.model.Categorie;
import com.edudon.repository.CategorieRepository;
import com.edudon.service.ImpactService;
import com.edudon.service.RemerciementService;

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

    /** Thank-you notes beneficiaries chose to share, without their names. */
    @GetMapping("/remerciements")
    public List<RemerciementDTO.PublicView> remerciements() {
        return remerciementService.publicWall();
    }
}
