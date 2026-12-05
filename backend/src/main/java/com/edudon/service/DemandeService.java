package com.edudon.service;

import com.edudon.model.enums.TypeNotification;
import com.edudon.dto.DemandeRequestDTO;
import com.edudon.dto.DemandeResponseDTO;
import com.edudon.dto.DonWithDemandesDTO;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.SousCategorie;
import com.edudon.model.User;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.StatutDon;
import com.edudon.model.enums.TypeDemande;
import com.edudon.repository.DemandeRepository;
import com.edudon.repository.DonRepository;
import com.edudon.repository.SousCategorieRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.edudon.security.RateLimiter;


import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class DemandeService {

    private final DemandeRepository demandeRepository;
    private final DonRepository donRepository;
    private final SousCategorieRepository sousCategorieRepository;
    private final UserService userService;
    private final DonService donService;
    private final NotificationService notificationService;
    private final ChatService chatService;
    private final ConfianceService confianceService;
    private final RateLimiter limiter;
    private final Verrous verrous;
    private final AttributionService attributionService;
  
    public DemandeService(DemandeRepository demandeRepository,
                          DonRepository donRepository,
                          SousCategorieRepository sousCategorieRepository,
                          UserService userService,
                          DonService donService,
                          NotificationService notificationService,
                          ChatService chatService,
                          ConfianceService confianceService,
                          RateLimiter limiter,
                          Verrous verrous,
                          AttributionService attributionService) {
        this.demandeRepository = demandeRepository;
        this.donRepository = donRepository;
        this.sousCategorieRepository = sousCategorieRepository;
        this.userService = userService;
        this.donService = donService;
        this.notificationService = notificationService;
        this.chatService = chatService;
        this.confianceService = confianceService;
        this.attributionService = attributionService;
        this.limiter = limiter;
        this.verrous = verrous;
    }

    @Transactional
    public DemandeResponseDTO createDemande(DemandeRequestDTO request) {
    User currentUser = userService.getCurrentUser();
    limiter.check("request:" + currentUser.getId(), 30, Duration.ofHours(1));
    if (currentUser.isDeleted()) {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Compte supprimé");
    }
    if (request == null || request.getType() == null) {
        throw InputValidator.bad("Le type de demande est obligatoire");
    }
    TypeDemande type;
    try {
        type = TypeDemande.valueOf(request.getType().trim().toUpperCase());
    } catch (IllegalArgumentException e) {
        throw InputValidator.bad("Type de demande invalide");
    }
    Demande demande = new Demande();
    demande.setBeneficiaire(currentUser);
    demande.setJustification(InputValidator.optional(request.getJustification(), "La justification", 2000));
    demande.setDetails(InputValidator.optional(request.getDetails(), "Les détails", 2000));
    demande.setType(type);
    demande.setStatut(StatutDemande.EN_ATTENTE);
    if (demande.getType() == TypeDemande.SPECIFIQUE) {

        if (request.getDonId() == null) {
            throw InputValidator.bad("Le don demandé est obligatoire");
        }
        Don don = donRepository.findById(request.getDonId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Don non trouvé"));
        verrous.prendre(don);   // one request on this item at a time

        if (don.getDonateur().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de demander son propre don");
        }

        if (don.getStatut() != StatutDon.DISPONIBLE || don.isArchived() || don.getDonateur().isDeleted() || don.isEnPause()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ce don n'est plus disponible");
        }

        List<Demande> demandes = demandeRepository
                .findByBeneficiaireAndDonAndArchivedFalse(currentUser, don);

        boolean hasActive = demandes.stream().anyMatch(d ->
                d.getStatut() == StatutDemande.EN_ATTENTE ||
                d.getStatut() == StatutDemande.APPROUVEE
        );

        long rejectedCount = demandes.stream()
                .filter(d -> d.getStatut() == StatutDemande.REJETEE)
                .count();

        if (hasActive) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Demande déjà en cours ou acceptée");
        }

        if (rejectedCount >= 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Nombre maximum de tentatives atteint");
        }

        demande.setDon(don);

    } else {

        if (request.getSousCategorieId() == null) {
            throw InputValidator.bad("La sous-catégorie est obligatoire");
        }
        SousCategorie sc = sousCategorieRepository.findById(request.getSousCategorieId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sous-catégorie non trouvée"));

        if (sc.isAutre() && (request.getArticleNom() == null || request.getArticleNom().isBlank())) {
            throw InputValidator.bad("Précisez le nom de l'article recherché.");
        }
        demande.setSousCategorie(sc);
        demande.setNiveauScolaire(InputValidator.optional(request.getNiveauScolaire(), "Le niveau scolaire", 100));
        demande.setArticleNom(InputValidator.optional(InputValidator.oneLine(request.getArticleNom()), "Le nom de l'article", 255));
    }

    Demande saved = demandeRepository.save(demande);

    // notification only for SPECIFIQUE
    if (saved.getDon() != null) {

        Don don = saved.getDon();

        String article = don.getArticleNom();

        notificationService.create(
            don.getDonateur(), TypeNotification.DEMANDE, "/donateur/demandes-recues",
            "Nouvelle demande de " + currentUser.getPrenom() + " " + currentUser.getNom()
                + " pour « " + article + " ». Vous pouvez lui répondre depuis « Demandes reçues »."
        );

        chatService.createChatIfNotExists(saved);
    }

    return convertToDTO(saved);
    }

    public List<DemandeResponseDTO> getMesDemandes() {
        User currentUser = userService.getCurrentUser();

        return demandeRepository.findByBeneficiaireAndArchivedFalse(currentUser)
        .stream()
        .filter(d -> {

            if (d.getDon() == null) {
                return true;
            }

            return !d.getDon().isArchived()
                && !d.getDon().getDonateur().isDeleted();
        })
        .map(this::convertToDTO)
        .toList();
    }
    @Transactional
    public void cancelDemande(Long id) {
        Demande demande = findDemande(id);
        verrous.prendre(demande);

        User currentUser = userService.getCurrentUser();
        if (!demande.getBeneficiaire().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }

        if (demande.getStatut() != StatutDemande.EN_ATTENTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible d'annuler cette demande");
        }

        demande.setStatut(StatutDemande.ANNULEE);
        demandeRepository.save(demande);
    }

    public List<DonWithDemandesDTO> getDemandesGroupedByDon() {

        User currentUser = userService.getCurrentUser();

        List<Don> myDons = donRepository.findByDonateurAndArchivedFalse(currentUser)
            .stream()
            .filter(d -> !d.getDonateur().isDeleted())
            .toList();

        return myDons.stream()
            .map(don -> {

            List<Demande> demandes = demandeRepository.findByDonAndArchivedFalse(don)
                .stream()
                .filter(d -> !d.getBeneficiaire().isDeleted())
                .toList();

            if (demandes.isEmpty()) return null;

            DonWithDemandesDTO dto = new DonWithDemandesDTO();
            dto.setDon(donService.convertToDTO(don, null));
            dto.setDemandes(
                demandes.stream()
                    .map(this::convertToDTO)
                    .toList()
            );

            dto.setPendingCount(
                (int) demandes.stream()
                    .filter(d -> d.getStatut() == StatutDemande.EN_ATTENTE)
                    .count()
            );

            return dto;
        })
        .filter(Objects::nonNull)
        .toList();
    }

    public long getPendingCount() {
        User currentUser = userService.getCurrentUser();
        return demandeRepository.countByDon_DonateurAndStatutAndArchivedFalse(currentUser, StatutDemande.EN_ATTENTE);
    }

    @Transactional
    public DemandeResponseDTO acceptDemande(Long id) {
        Demande demande = findDemande(id);
        if (demande.getType() != TypeDemande.SPECIFIQUE || demande.getDon() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible d'accepter une demande générale");
        }
        Don don = demande.getDon();
        User currentUser = userService.getCurrentUser();
        if (!don.getDonateur().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        // Read again under lock: another acceptance may have just happened.
        verrous.prendre(don);
        verrous.prendre(demande);
        if (demande.getStatut() != StatutDemande.EN_ATTENTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cette demande n'est plus en attente");
        }
        if (don.getStatut() != StatutDon.DISPONIBLE || don.isArchived()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ce don n'est plus disponible");
        }

        demande.setStatut(StatutDemande.APPROUVEE);
        demandeRepository.save(demande);
        don.setStatut(StatutDon.ASSIGNE);
        donRepository.save(don);

        String article = articleOf(don);
        // Only one beneficiary can receive the don: the other requests are closed.
        for (Demande other : demandeRepository.findByDonAndStatutAndArchivedFalse(don, StatutDemande.EN_ATTENTE)) {
            other.setStatut(StatutDemande.REJETEE);
            other.setFermeeParAttribution(true);   // reopens if this handover is cancelled
            demandeRepository.save(other);
            notificationService.create(other.getBeneficiaire(), TypeNotification.REFUSEE, "/beneficiaire/parcourir",
                "« " + article + " » a été attribué à une autre personne. D'autres dons similaires sont peut-être disponibles.");
        }
        notificationService.create(demande.getBeneficiaire(), TypeNotification.ACCEPTEE, "/beneficiaire/chat/" + demande.getId(),
            "Bonne nouvelle : votre demande pour « " + article + " » a été acceptée. Vous pouvez échanger avec le donateur dans Messages.");
        chatService.marquerAcceptee(demande);
        attributionService.annoncer(demande);
        return convertToDTO(demande);
    }

    @Transactional
    public DemandeResponseDTO rejectDemande(Long id) {
        Demande demande = findDemande(id);
        Don don = demande.getDon();
        if (don == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de refuser une demande générale");
        }
        User currentUser = userService.getCurrentUser();
        if (!don.getDonateur().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        verrous.prendre(demande);
        if (demande.getStatut() != StatutDemande.EN_ATTENTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cette demande n'est plus en attente");
        }
        demande.setStatut(StatutDemande.REJETEE);
        demandeRepository.save(demande);
        notificationService.create(demande.getBeneficiaire(), TypeNotification.REFUSEE, "/beneficiaire/parcourir",
            "Votre demande pour « " + articleOf(don) + " » n'a pas pu être retenue. D'autres articles vous attendent peut-être dans « Trouver un article ».");
        return convertToDTO(demande);
    }

    /** Open general requests a donor can answer (not their own: they cannot answer those). */
    public List<DemandeResponseDTO> getDemandesLibres() {
        Long me = userService.getCurrentUser().getId();
        return demandeRepository.findByTypeAndStatutAndArchivedFalse(
                TypeDemande.LIBRE,
                StatutDemande.EN_ATTENTE
            )
            .stream()
            .filter(d -> !d.getBeneficiaire().isDeleted())
            .filter(d -> !d.getBeneficiaire().getId().equals(me))
            .map(this::convertToDTO)
            .toList();
    }

    public List<DemandeResponseDTO> getAllDemandes() {
        return demandeRepository.findAllByArchivedFalse()
            .stream()
            .filter(d -> !d.getBeneficiaire().isDeleted())
            .filter(d -> d.getDon() == null || !d.getDon().getDonateur().isDeleted())
            .map(this::convertToDTO)
            .toList();
    }

    public void archiveDemande(Long id) {
        Demande demande = findDemande(id);
        demande.setArchived(true);
        demandeRepository.save(demande);
    }

    private Demande findDemande(Long id) {
        return demandeRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Demande non trouvée"));
    }

    private static String articleOf(Don don) {
        return don != null ? don.getArticleNom() : "article";
    }

    private DemandeResponseDTO convertToDTO(Demande demande) {

    DemandeResponseDTO dto = new DemandeResponseDTO();

    dto.setId(demande.getId());
    dto.setType(demande.getType().name());
    dto.setStatut(demande.getStatut().name());
    dto.setDateDemande(demande.getDateDemande());
    dto.setJustification(demande.getJustification());
    dto.setDetails(demande.getDetails());

    dto.setBeneficiaireNom(demande.getBeneficiaire().getNom());
    dto.setBeneficiairePrenom(demande.getBeneficiaire().getPrenom());
    dto.setBeneficiaireRegion(demande.getBeneficiaire().getRegion());
    dto.setBeneficiaireConfiance(confianceService.famille(demande.getBeneficiaire()));

    if (demande.getType() == TypeDemande.SPECIFIQUE && demande.getDon() != null) {

        Don don = demande.getDon();
        dto.setDonId(don.getId());
        dto.setDonStatut(don.getStatut() != null ? don.getStatut().name() : null);

        dto.setDonArticleNom(don.getArticleNom());
        dto.setDonNiveauScolaire(don.getNiveauScolaire());
        dto.setPhotoUrl(don.getPhotoUrl());
        dto.setDonSousCategorie(don.getSousCategorie().getNom());
        dto.setDonCategorie(don.getSousCategorie().getCategorie().getNom());

    } else if (demande.getSousCategorie() != null) {

        dto.setSousCategorie(demande.getSousCategorie().getNom());
        dto.setSousCategorieId(demande.getSousCategorie().getId());
        dto.setNiveauScolaire(demande.getNiveauScolaire());
        dto.setArticleNom(demande.getArticleNom());
    }

    return dto;
}
}
