package com.smartschool.donate.service;

import java.time.LocalDate;
import java.time.Duration;
import java.time.LocalDateTime;
import com.smartschool.donate.security.RateLimiter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.smartschool.donate.dto.ChangePasswordRequestDTO;
import com.smartschool.donate.dto.UserProfileDTO;
import com.smartschool.donate.dto.UserRequestDTO;
import com.smartschool.donate.dto.UserResponseDTO;
import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.PendingRegistration;
import com.smartschool.donate.model.Role;
import com.smartschool.donate.model.User;
import com.smartschool.donate.repository.DemandeRepository;
import com.smartschool.donate.repository.DonRepository;
import com.smartschool.donate.repository.PendingRegistrationRepository;
import com.smartschool.donate.repository.RoleRepository;
import com.smartschool.donate.repository.UserRepository;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);
    private static final String ADMIN = "ADMIN";

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final DonRepository donRepository;
    private final DemandeRepository demandeRepository;
    private final PendingRegistrationRepository pendingRegistrationRepository;
    private final RateLimiter limiter;

    public UserService(UserRepository userRepository,
                       RoleRepository roleRepository,
                       PasswordEncoder passwordEncoder,
                       AuthService authService,
                       DonRepository donRepository,
                       DemandeRepository demandeRepository,
                       PendingRegistrationRepository pendingRegistrationRepository,
                       RateLimiter limiter) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authService = authService;
        this.donRepository = donRepository;
        this.demandeRepository = demandeRepository;
        this.pendingRegistrationRepository = pendingRegistrationRepository;
        this.limiter = limiter;
    }

    // ── Registration ──────────────────────────────────────────────────────────

    /**
     * Stores the registration as pending and emails a verification code.
     * The real {@link User} is only created once the email is confirmed.
     */
    @Transactional
    public String createUser(UserRequestDTO dto) {
        limiter.check("signup-ip:" + RateLimiter.ip(), 40, Duration.ofHours(1));
        if (dto == null) {
            throw InputValidator.bad("Données d'inscription manquantes");
        }
        String email = InputValidator.email(dto.getEmail());
        InputValidator.password(dto.getPassword());
        String nom = InputValidator.required(dto.getNom(), "Le nom", 60);
        String prenom = InputValidator.required(dto.getPrenom(), "Le prénom", 60);

        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw InputValidator.bad("Email déjà utilisé");
        }
        InputValidator.notPersonal(dto.getPassword(), email, nom, prenom);
        limiter.check("signup:" + email, 4, Duration.ofHours(1));
        // Earlier unfinished sign-ups are left alone: each belongs to the browser that started it.
        String secret = AuthService.newSecret();

        PendingRegistration pending = new PendingRegistration();
        pending.setNom(nom);
        pending.setPrenom(prenom);
        pending.setEmail(email);
        pending.setPassword(passwordEncoder.encode(dto.getPassword()));
        pending.setRegion(InputValidator.optional(dto.getRegion(), "La région", 60));
        pending.setTelephone(InputValidator.optional(dto.getTelephone(), "Le téléphone", 20));
        pending.setDateNaissance(validBirthDate(dto.getDateNaissance()));
        pending.setTokenHash(AuthService.sha256(secret));
        pending.setLangue(Traductions.courante());
        pendingRegistrationRepository.save(pending);

        try {
            authService.sendVerificationCode(secret);
        } catch (Exception e) {
            // The user can ask for a new code from the verification page.
            log.warn("Verification email failed for a new registration: {}", e.getMessage());
        }
        return secret;
    }

    // ── Current user ──────────────────────────────────────────────────────────

    public User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Non authentifié");
        }
        User user;
        if (authentication.getPrincipal() instanceof User principal) {
            user = principal;
        } else {
            user = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Utilisateur introuvable"));
        }
        // Throttle lastSeen DB writes to once per minute to avoid a write on every request
        if (user.getLastSeen() == null || user.getLastSeen().isBefore(LocalDateTime.now().minusMinutes(1))) {
            user.setLastSeen(LocalDateTime.now());
            userRepository.save(user);
        }
        return user;
    }

    /** Remembers the language the member reads in (for emails and reminders). */
    public void changerLangue(String langue) {
        if (!Traductions.FR.equals(langue) && !Traductions.AR.equals(langue)) {
            throw InputValidator.bad("Langue inconnue");
        }
        userRepository.updateLangue(getCurrentUser().getId(), langue);
    }

    // ── Role switching (USER ⇄ DONATEUR ⇄ BENEFICIAIRE) ───────────────────────

    public User devenirDonateur() {
        User user = getCurrentUser();
        user.setRole(switchableRole(user, "DONATEUR"));
        userRepository.save(user);
        return user;
    }

    public User devenirBeneficiaire() {
        User user = getCurrentUser();
        user.setRole(switchableRole(user, "BENEFICIAIRE"));
        userRepository.save(user);
        return user;
    }

    private Role switchableRole(User user, String roleName) {
        if (isAdmin(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Un administrateur ne peut pas changer d'espace");
        }
        Role role = roleRepository.findByNom(roleName);
        if (role == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Rôle " + roleName + " non trouvé");
        }
        return role;
    }

    // ── Admin user management ─────────────────────────────────────────────────

    public List<UserResponseDTO> getAllUsers() {
        return userRepository.findByDeletedFalse().stream().map(this::convertToDTO).toList();
    }

    /** Admins can read anyone; other users only themselves (no leaking of emails/phones). */
    public UserResponseDTO getUserById(Long id) {
        User current = getCurrentUser();
        if (!isAdmin(current) && !current.getId().equals(id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        return convertToDTO(findUser(id));
    }

    public UserResponseDTO updateUser(Long id, UserProfileDTO changes) {
        User existing = findUser(id);
        if (changes == null) {
            throw InputValidator.bad("Données manquantes");
        }
        if (changes.getEmail() != null) {
            String email = InputValidator.email(changes.getEmail());
            userRepository.findByEmailIgnoreCase(email)
                .filter(other -> !other.getId().equals(existing.getId()))
                .ifPresent(other -> { throw InputValidator.bad("Email déjà utilisé"); });
            existing.setEmail(email);
        }
        if (changes.getNom() != null) existing.setNom(InputValidator.required(changes.getNom(), "Le nom", 60));
        if (changes.getPrenom() != null) existing.setPrenom(InputValidator.required(changes.getPrenom(), "Le prénom", 60));
        existing.setRegion(InputValidator.optional(changes.getRegion(), "La région", 60));
        existing.setTelephone(InputValidator.optional(changes.getTelephone(), "Le téléphone", 20));
        existing.setDateNaissance(validBirthDate(changes.getDateNaissance()));
        return convertToDTO(userRepository.save(existing));
    }

    public void archiveUser(Long id) {
        User user = findUser(id);
        guardNotSelfOrAdmin(user);
        user.setArchived(true);
        userRepository.save(user);
    }

    public UserResponseDTO toggleActif(Long id) {
        User user = findUser(id);
        guardNotSelfOrAdmin(user);
        user.setActif(!user.isActif());
        userRepository.save(user);
        return convertToDTO(user);
    }

    /** Soft-deletes the user and archives their dons and requests. */
    @Transactional
    public void deleteUser(Long userId) {
        User user = findUser(userId);
        guardNotSelfOrAdmin(user);
        user.setDeleted(true);
        user.setActif(false);

        List<Don> dons = donRepository.findByDonateur(user);
        for (Don don : dons) {
            don.setArchived(true);
            List<Demande> demandesOnDon = demandeRepository.findByDonAndArchivedFalse(don);
            demandesOnDon.forEach(d -> d.setArchived(true));
            demandeRepository.saveAll(demandesOnDon);
        }
        donRepository.saveAll(dons);

        List<Demande> userDemandes = demandeRepository.findByBeneficiaireAndArchivedFalse(user);
        userDemandes.forEach(d -> d.setArchived(true));
        demandeRepository.saveAll(userDemandes);

        userRepository.save(user);
    }

    private void guardNotSelfOrAdmin(User target) {
        User current = getCurrentUser();
        if (current.getId().equals(target.getId())) {
            throw InputValidator.bad("Vous ne pouvez pas effectuer cette action sur votre propre compte");
        }
        if (isAdmin(target)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Impossible de modifier un compte administrateur");
        }
    }

    // ── Profile ───────────────────────────────────────────────────────────────

    public void changePassword(ChangePasswordRequestDTO request) {
        User user = getCurrentUser();
        String key = "password:" + user.getId();
        if (limiter.isBlocked(key, 5)) throw RateLimiter.tooMany();
        if (request == null || request.getAncienMotDePasse() == null
            || !passwordEncoder.matches(request.getAncienMotDePasse(), user.getPassword())) {
            limiter.tryAcquire(key, 5, Duration.ofMinutes(15));
            throw InputValidator.bad("L'ancien mot de passe est incorrect");
        }
        InputValidator.password(request.getNouveauMotDePasse());
        InputValidator.notPersonal(request.getNouveauMotDePasse(), user.getEmail(), user.getNom(), user.getPrenom());
        if (passwordEncoder.matches(request.getNouveauMotDePasse(), user.getPassword())) {
            throw InputValidator.bad("Le nouveau mot de passe doit être différent de l'ancien");
        }
        user.setPassword(passwordEncoder.encode(request.getNouveauMotDePasse()));
        userRepository.save(user);
        userRepository.endSessions(user.getId());
        user.setTokenVersion(user.getTokenVersion() + 1);
        limiter.reset(key);
    }

    public UserProfileDTO getProfile() {
        User user = getCurrentUser();
        UserProfileDTO dto = new UserProfileDTO();
        dto.setId(user.getId());
        dto.setNom(user.getNom());
        dto.setPrenom(user.getPrenom());
        dto.setEmail(user.getEmail());
        dto.setTelephone(user.getTelephone());
        dto.setRegion(user.getRegion());
        dto.setCreatedAt(user.getCreatedAt());
        dto.setDateNaissance(user.getDateNaissance());
        return dto;
    }

    public UserProfileDTO updateProfile(UserProfileDTO dto) {
        if (dto == null) {
            throw InputValidator.bad("Données manquantes");
        }
        User user = getCurrentUser();
        String nom = InputValidator.required(dto.getNom(), "Le nom", 60);
        String prenom = InputValidator.required(dto.getPrenom(), "Le prénom", 60);

        if (!Objects.equals(user.getNom(), nom) || !Objects.equals(user.getPrenom(), prenom)) {
            if (user.getLastNameUpdate() != null
                && LocalDateTime.now().isBefore(user.getLastNameUpdate().plusDays(60))) {
                throw InputValidator.bad("Vous pourrez modifier votre nom 60 jours après la dernière modification.");
            }
            user.setNom(nom);
            user.setPrenom(prenom);
            user.setLastNameUpdate(LocalDateTime.now());
        }
        user.setTelephone(InputValidator.optional(dto.getTelephone(), "Le téléphone", 20));
        user.setRegion(InputValidator.optional(dto.getRegion(), "La région", 60));
        user.setDateNaissance(validBirthDate(dto.getDateNaissance()));
        userRepository.save(user);
        return getProfile();
    }

    public List<Map<String, Object>> getRecentActivity() {
        User user = getCurrentUser();
        List<Map<String, Object>> activities = new ArrayList<>();

        donRepository.findTop5ByDonateurOrderByDateDonDesc(user).forEach(don -> activities.add(Map.of(
            "type", "don",
            "description", Traductions.dans(Traductions.courante(), "Don publié : " + don.getArticleNom()),
            "date", don.getDateDon()
        )));
        demandeRepository.findTop5ByBeneficiaireOrderByDateDemandeDesc(user).forEach(demande -> activities.add(Map.of(
            "type", "demande",
            "description", Traductions.dans(Traductions.courante(), "Demande soumise"),
            "date", demande.getDateDemande()
        )));

        activities.sort((a, b) -> ((LocalDateTime) b.get("date")).compareTo((LocalDateTime) a.get("date")));
        return activities.stream().limit(5).toList();
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    public UserResponseDTO convertToDTO(User user) {
        return new UserResponseDTO(
            user.getId(),
            user.getNom(),
            user.getPrenom(),
            user.getEmail(),
            user.getRegion(),
            user.getTelephone(),
            user.isActif(),
            user.getRole() != null ? user.getRole().getNom() : "USER"
        );
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }

    private static boolean isAdmin(User user) {
        return user.getRole() != null && ADMIN.equals(user.getRole().getNom());
    }

    private static LocalDate validBirthDate(LocalDate date) {
        if (date == null) return null;
        LocalDate today = LocalDate.now();
        if (date.isAfter(today) || date.isBefore(today.minusYears(120))) {
            throw InputValidator.bad("La date de naissance n'est pas valide");
        }
        return date;
    }
}
