package com.edudon.service;

import com.edudon.model.enums.TypeNotification;
import com.edudon.security.RateLimiter;


import java.time.Duration;
import java.util.List;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.edudon.dto.DonMaterielRequestDTO;
import com.edudon.dto.DonMaterielUpdateDTO;
import com.edudon.dto.DonResponseDTO;
import com.edudon.model.Categorie;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.DonPhoto;
import com.edudon.model.SousCategorie;
import com.edudon.model.User;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.StatutDon;
import com.edudon.model.enums.TypeDemande;
import com.edudon.repository.CategorieRepository;
import com.edudon.repository.DemandeRepository;
import com.edudon.repository.DonRepository;
import com.edudon.repository.SignalementRepository;
import com.edudon.repository.SousCategorieRepository;

@Service
public class DonService {

    private static final Logger log = LoggerFactory.getLogger(DonService.class);
    private static final int MAX_QUANTITE = 1000;
    private static final int MAX_TEXT = 255;
    public static final int MAX_PHOTOS = 5;
    /** Allowed conditions, best first. */
    public static final java.util.Set<String> ETATS = java.util.Set.of("NEUF", "TRES_BON", "BON", "USAGE");

    private final DonRepository donRepository;
    private final SousCategorieRepository sousCategorieRepository;
    private final CategorieRepository categorieRepository;
    private final DemandeRepository demandeRepository;
    private final UserService userService;
    private final SignalementRepository signalementRepository;
    private final FileStorageService fileStorageService;
    private final NotificationService notificationService;
    private final ChatService chatService;
    private final ConfianceService confianceService;
    private final MatchingService matchingService;
    private final RateLimiter limiter;
    private final Verrous verrous;
    private final AttributionService attributionService;

    public DonService(DonRepository donRepository,
                      SousCategorieRepository sousCategorieRepository,
                      CategorieRepository categorieRepository,
                      DemandeRepository demandeRepository,
                      UserService userService,
                      SignalementRepository signalementRepository,
                      FileStorageService fileStorageService,
                      NotificationService notificationService,
                      ChatService chatService,
                      ConfianceService confianceService,
                      MatchingService matchingService,
                      RateLimiter limiter,
                      Verrous verrous,
                      AttributionService attributionService) {
        this.donRepository = donRepository;
        this.sousCategorieRepository = sousCategorieRepository;
        this.categorieRepository = categorieRepository;
        this.demandeRepository = demandeRepository;
        this.userService = userService;
        this.signalementRepository = signalementRepository;
        this.fileStorageService = fileStorageService;
        this.notificationService = notificationService;
        this.chatService = chatService;
        this.confianceService = confianceService;
        this.matchingService = matchingService;
        this.limiter = limiter;
        this.verrous = verrous;
        this.attributionService = attributionService;
    }

    // ── Create ────────────────────────────────────────────────────────────────

    @Transactional
    public DonResponseDTO addDonMateriel(DonMaterielRequestDTO request, List<MultipartFile> photos) {
        if (request == null) {
            throw badRequest("Données du don manquantes");
        }
        validateQuantite(request.getQuantite());
        if (request.getSousCategorieId() == null) {
            throw badRequest("La sous-catégorie est obligatoire");
        }
        SousCategorie sousCategorie = sousCategorieRepository.findById(request.getSousCategorieId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sous-catégorie introuvable"));

        List<MultipartFile> files = nonEmpty(photos);
        if (files.size() > MAX_PHOTOS) {
            throw badRequest("Maximum " + MAX_PHOTOS + " photos par don");
        }
        limiter.check("don:" + userService.getCurrentUser().getId(), 15, Duration.ofHours(1));
        // Validate every file BEFORE sending anything anywhere.
        files.forEach(fileStorageService::validateImage);

        User user = userService.getCurrentUser();
        Demande besoin = request.getBesoinId() != null ? findOpenBesoin(request.getBesoinId(), user) : null;

        if (files.isEmpty()) {
            throw badRequest("Ajoutez au moins une photo de l'article : elle aide à choisir.");
        }

        Don don = new Don();
        don.setDonateur(user);
        don.setArchived(false);
        // Published straight away; members can report a problem (see SignalementService).
        don.setStatut(StatutDon.DISPONIBLE);
        don.setQuantite(request.getQuantite());
        don.setRegionDisponibilite(trim(request.getRegionDisponibilite()));
        don.setNiveauScolaire(trim(request.getNiveauScolaire()));
        don.setEtat(validEtat(request.getEtat()));
        don.setSousCategorie(sousCategorie);

        String articleNom = trim(request.getArticleNom());
        if (articleNom == null || articleNom.isBlank()) {
            if (sousCategorie.isAutre()) throw badRequest("Précisez le nom de l'article.");
            articleNom = sousCategorie.getNom();
        }
        don.setArticleNom(articleNom);

        for (MultipartFile file : files) {
            addPhoto(don, fileStorageService.storeImage(file, "dons"));
        }

        Don saved = donRepository.save(don);
        if (besoin != null) {
            linkToBesoin(saved, besoin);
        } else {
            // People who asked for this kind of item hear about it straight away.
            matchingService.alertFamilies(saved);
        }
        return convertToDTO(saved, null);
    }

    /** A general request the current donor may answer: open, general, not their own. */
    private Demande findOpenBesoin(Long besoinId, User donor) {
        Demande besoin = demandeRepository.findById(besoinId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Besoin introuvable"));
        verrous.prendre(besoin);   // one answer at a time
        if (besoin.getType() != TypeDemande.LIBRE || besoin.getStatut() != StatutDemande.EN_ATTENTE || besoin.isArchived()) {
            throw badRequest("Ce besoin n'est plus ouvert");
        }
        if (besoin.getBeneficiaire().getId().equals(donor.getId())) {
            throw badRequest("Vous ne pouvez pas répondre à votre propre besoin");
        }
        return besoin;
    }

    /**
     * Turns the general request into a request for this exact don. If the don is already
     * visible, it is reserved for that person straight away (the donor chose to answer them);
     * otherwise it waits in "Demandes reçues" until the admin validates the don.
     */
    private void linkToBesoin(Don don, Demande besoin) {
        besoin.setType(TypeDemande.SPECIFIQUE);
        besoin.setDon(don);
        String donor = don.getDonateur().getPrenom() + " " + don.getDonateur().getNom();
        if (don.getStatut() == StatutDon.DISPONIBLE) {
            besoin.setStatut(StatutDemande.APPROUVEE);
            don.setStatut(StatutDon.ASSIGNE);
            donRepository.save(don);
            demandeRepository.save(besoin);
            chatService.marquerAcceptee(besoin);
            notificationService.create(besoin.getBeneficiaire(), TypeNotification.ACCEPTEE, "/beneficiaire/chat/" + besoin.getId(),
                "Bonne nouvelle : " + donor + " a répondu à votre demande avec « " + don.getArticleNom()
                + " ». Vous pouvez convenir de la remise dans Messages.");
            attributionService.annoncer(besoin);
        } else {
            demandeRepository.save(besoin);
            notificationService.create(besoin.getBeneficiaire(), TypeNotification.ACCEPTEE, "/beneficiaire/mes-demandes",
                donor + " vous propose « " + don.getArticleNom() + " ». Le don sera disponible dès sa validation par notre équipe.");
        }
    }

    // ── Read ──────────────────────────────────────────────────────────────────

    public List<DonResponseDTO> getMesDons() {
        User user = userService.getCurrentUser();
        return donRepository.findByDonateurAndArchivedFalseOrderByDateDonDesc(user).stream()
            .map(d -> convertToDTO(d, null))
            .toList();
    }

    /** Kept for API compatibility: every don is a material don now. */
    public List<DonResponseDTO> getMesDonsMateriel() {
        return getMesDons();
    }

    public List<DonResponseDTO> getAllDons() {
        return donRepository.findByArchivedFalse().stream()
            .map(d -> convertToDTO(d, null))
            .toList();
    }

    public List<DonResponseDTO> getAvailableDons() {
        User currentUser = userService.getCurrentUser();
        // Dons this member reported are no longer offered to them.
        java.util.Set<Long> reported = new java.util.HashSet<>(signalementRepository.findDonIdsReportedBy(currentUser));
        return donRepository.findByStatutAndArchivedFalse(StatutDon.DISPONIBLE).stream()
            .filter(d -> !d.getDonateur().isDeleted())
            .filter(d -> !d.getDonateur().getId().equals(currentUser.getId()))
            .filter(d -> !reported.contains(d.getId()))
            .filter(d -> !d.isEnPause())   // not confirmed for 45 days: likely gone
            .map(d -> convertToDTO(d, currentUser))
            .toList();
    }

    /** Available dons, optionally limited to a category, a search text and a governorate ("Le Kef", "kef"… all match). */
    public List<DonResponseDTO> getAvailableDonsFiltered(Long categorieId, String search, String region) {
        List<DonResponseDTO> dons = getAvailableDons();

        if (region != null && Regions.governorate(region).isPresent()) {
            dons = dons.stream().filter(d -> Regions.sameGovernorate(d.getRegionDisponibilite(), region)).toList();
        }

        if (categorieId != null && categorieId > 0) {
            String categorieName = categorieRepository.findById(categorieId).map(Categorie::getNom).orElse(null);
            if (categorieName != null) {
                dons = dons.stream().filter(d -> categorieName.equals(d.getCategorie())).toList();
            }
        }

        if (search != null && !search.isBlank()) {
            String q = search.trim().toLowerCase(Locale.ROOT);
            // Members may search with the name they see, in English or Arabic.
            java.util.Set<String> translated = new java.util.HashSet<>();
            for (Categorie c : getCategories()) {
                if (contains(c.getNomEn(), q) || contains(c.getNomAr(), q)) translated.add(c.getNom());
                for (SousCategorie s : c.getSousCategories()) {
                    if (!s.isAutre() && (contains(s.getNomEn(), q) || contains(s.getNomAr(), q))) {
                        translated.add(c.getNom() + "/" + s.getNom());
                    }
                }
            }
            dons = dons.stream()
                .filter(d -> translated.contains(d.getCategorie())
                          || translated.contains(d.getCategorie() + "/" + d.getSousCategorie())
                          || contains(d.getArticleNom(), q) || contains(d.getSousCategorie(), q)
                          || contains(d.getCategorie(), q) || contains(d.getRegionDisponibilite(), q))
                .toList();
        }
        return dons;
    }

    public List<Categorie> getCategories() {
        return categorieRepository.findAllByOrderByPositionAscIdAsc();
    }

    // ── Admin moderation ──────────────────────────────────────────────────────

    public DonResponseDTO validerDon(Long id) {
        Don don = findDon(id);
        if (don.getStatut() != StatutDon.EN_ATTENTE && don.getStatut() != StatutDon.REJETE) {
            throw badRequest("Ce don est déjà validé ou attribué");
        }
        don.setStatut(StatutDon.DISPONIBLE);
        donRepository.save(don);
        notificationService.create(don.getDonateur(), TypeNotification.MODERATION, "/donateur/mes-dons",
            "Votre don « " + don.getArticleNom() + " » a été validé : il est désormais visible par les bénéficiaires.");
        return convertToDTO(don, null);
    }

    public DonResponseDTO rejeterDon(Long id) {
        Don don = findDon(id);
        if (don.getStatut() == StatutDon.ASSIGNE || don.getStatut() == StatutDon.DISTRIBUE) {
            throw badRequest("Ce don est déjà attribué à un bénéficiaire");
        }
        don.setStatut(StatutDon.REJETE);
        donRepository.save(don);
        notificationService.create(don.getDonateur(), TypeNotification.MODERATION, "/donateur/mes-dons",
            "Votre don « " + don.getArticleNom() + " » n'a pas pu être publié. Vérifiez la photo et la description, puis n'hésitez pas à le proposer à nouveau.");
        return convertToDTO(don, null);
    }

    // ── Update / archive ──────────────────────────────────────────────────────

    @Transactional
    public DonResponseDTO updateDon(Long id, DonMaterielUpdateDTO request, List<MultipartFile> newPhotos) {
        Don don = donRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Don introuvable"));
        User currentUser = userService.getCurrentUser();

        if (!don.getDonateur().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        if (don.isArchived() || (don.getStatut() != StatutDon.DISPONIBLE && don.getStatut() != StatutDon.EN_ATTENTE)) {
            throw badRequest("Ce don ne peut plus être modifié");
        }
        if (request == null) {
            throw badRequest("Données du don manquantes");
        }
        validateQuantite(request.getQuantite());

        don.setQuantite(request.getQuantite());
        don.setRegionDisponibilite(trim(request.getRegionDisponibilite()));
        if (request.getEtat() != null && !request.getEtat().isBlank()) {
            don.setEtat(validEtat(request.getEtat()));
        }

        List<MultipartFile> files = nonEmpty(newPhotos);
        if (!files.isEmpty()) limiter.check("photos:" + currentUser.getId(), 40, Duration.ofHours(1));
        files.forEach(fileStorageService::validateImage);

        List<String> toRemove = request.getRemovePhotos() == null ? List.of() : request.getRemovePhotos();
        int remaining = (int) don.getPhotos().stream().filter(p -> !toRemove.contains(p.getUrl())).count();
        if (remaining + files.size() > MAX_PHOTOS) {
            throw badRequest("Maximum " + MAX_PHOTOS + " photos par don");
        }

        don.getPhotos().removeIf(p -> {
            if (toRemove.contains(p.getUrl())) {
                fileStorageService.deleteQuietly(p.getUrl());
                return true;
            }
            return false;
        });
        for (MultipartFile file : files) {
            addPhoto(don, fileStorageService.storeImage(file, "dons"));
        }
        renumberPhotos(don);

        donRepository.save(don);
        return convertToDTO(don, null);
    }

    /** The donor says the item can still be picked up: it stays (or comes back) online. */
    @Transactional
    public DonResponseDTO confirmerDisponible(Long id) {
        Don don = donRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Don introuvable"));
        User currentUser = userService.getCurrentUser();
        if (!don.getDonateur().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        if (don.isArchived() || don.getStatut() != StatutDon.DISPONIBLE) {
            throw badRequest("Ce don n'est plus proposé");
        }
        don.setDateConfirmation(java.time.LocalDateTime.now());
        don.setRappelDisponibiliteAt(null);
        donRepository.save(don);
        return convertToDTO(don, null);
    }

    /** Archives a don and closes every request still waiting on it. */
    @Transactional
    public void archiveDon(Long id) {
        Don don = donRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Don introuvable"));
        User currentUser = userService.getCurrentUser();
        boolean isAdmin = "ADMIN".equals(currentUser.getRole().getNom());
        if (!isAdmin && !don.getDonateur().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }

        verrous.prendre(don);
        List<Demande> pending = demandeRepository.findByDonAndStatutAndArchivedFalse(don, StatutDemande.EN_ATTENTE);
        for (Demande d : pending) {
            d.setStatut(StatutDemande.REJETEE);
            notificationService.create(d.getBeneficiaire(), TypeNotification.REFUSEE, "/beneficiaire/parcourir",
                "« " + articleOf(don) + " » n'est plus disponible, votre demande a donc été clôturée.");
        }
        demandeRepository.saveAll(pending);

        don.setArchived(true);
        donRepository.save(don);
    }

    // ── Mapping ───────────────────────────────────────────────────────────────

    public DonResponseDTO convertToDTO(Don don, User currentUser) {
        DonResponseDTO dto = new DonResponseDTO();
        dto.setId(don.getId());
        dto.setDateDon(don.getDateDon());
        dto.setStatut(don.getStatut());
        dto.setDonateurNom(don.getDonateur().getNom());
        dto.setDonateurPrenom(don.getDonateur().getPrenom());
        dto.setDonateurId(don.getDonateur().getId());
        dto.setType("MATERIEL");
        dto.setPhotoUrl(don.getPhotoUrl());
        dto.setPhotos(don.getPhotoUrls());
        dto.setDateConfirmation(don.getDateConfirmation());
        if (don.getStatut() == StatutDon.DISPONIBLE && !don.isArchived()) {
            dto.setaConfirmer(don.isAConfirmer());
            dto.setEnPause(don.isEnPause());
        }

        dto.setQuantite(don.getQuantite());
        dto.setRegionDisponibilite(don.getRegionDisponibilite());
        dto.setArticleNom(don.getArticleNom());
        dto.setNiveauScolaire(don.getNiveauScolaire());
        dto.setEtat(don.getEtat());
        dto.setSousCategorie(don.getSousCategorie().getNom());
        dto.setCategorie(don.getSousCategorie().getCategorie().getNom());

        if (currentUser != null) {
            dto.setDonateurConfiance(confianceService.donateur(don.getDonateur()));
            Demande demande = demandeRepository
                .findFirstByBeneficiaireAndDonAndArchivedFalseOrderByDateDemandeDesc(currentUser, don)
                .orElse(null);
            long rejectedCount = demandeRepository
                .countByBeneficiaireAndDonAndStatutAndArchivedFalse(currentUser, don, StatutDemande.REJETEE);

            StatutDemande statut = demande != null ? demande.getStatut() : null;
            boolean hasPending = statut == StatutDemande.EN_ATTENTE;
            boolean hasApproved = statut == StatutDemande.APPROUVEE;

            dto.setAlreadyRequested(hasPending || hasApproved || statut == StatutDemande.REJETEE);
            dto.setDemandeStatut(statut != null ? statut.name() : null);
            dto.setCanRequest(!hasPending && !hasApproved && rejectedCount < 2);
            dto.setRejectedCount((int) rejectedCount);
        }
        return dto;
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private static void addPhoto(Don don, String url) {
        don.getPhotos().add(new DonPhoto(don, url, don.getPhotos().size()));
        renumberPhotos(don);
    }

    /** Keeps positions 0..n-1; 0 is the cover. */
    private static void renumberPhotos(Don don) {
        for (int i = 0; i < don.getPhotos().size(); i++) {
            don.getPhotos().get(i).setPosition(i);
        }
    }

    private static List<MultipartFile> nonEmpty(List<MultipartFile> files) {
        if (files == null) return List.of();
        return files.stream().filter(f -> f != null && !f.isEmpty()).toList();
    }

    private Don findDon(Long id) {
        return donRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Don non trouvé"));
    }

    private static void validateQuantite(Integer quantite) {
        if (quantite == null || quantite < 1 || quantite > MAX_QUANTITE) {
            throw badRequest("La quantité doit être comprise entre 1 et " + MAX_QUANTITE);
        }
    }

    private static String articleOf(Don don) {
        return don.getArticleNom();
    }

    private static boolean contains(String value, String q) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(q);
    }

    private static String trim(String value) {
        if (value == null) return null;
        String t = InputValidator.oneLine(value);
        return t.length() > MAX_TEXT ? t.substring(0, MAX_TEXT) : t;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static String validEtat(String etat) {
        if (etat == null || etat.isBlank()) return null;
        String e = etat.trim().toUpperCase(Locale.ROOT);
        if (!ETATS.contains(e)) {
            throw badRequest("État de l'article invalide");
        }
        return e;
    }
}
