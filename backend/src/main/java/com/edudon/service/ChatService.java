package com.edudon.service;

import com.edudon.model.enums.TypeNotification;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.edudon.dto.MeetingDTO;


import com.edudon.model.Chat;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.StatutDon;
import com.edudon.repository.DonRepository;
import com.edudon.model.User;
import com.edudon.repository.ChatRepository;
import com.edudon.repository.DemandeRepository;

@Service
public class ChatService {

    private final ChatRepository chatRepository;
    private final DemandeRepository demandeRepository;
    private final MessageService messageService;
    private final DonRepository donRepository;
    private final NotificationService notificationService;
    private final Verrous verrous;

    public ChatService(ChatRepository chatRepository, DemandeRepository demandeRepository,
                       MessageService messageService, DonRepository donRepository,
                       NotificationService notificationService, Verrous verrous) {
        this.chatRepository = chatRepository;
        this.demandeRepository = demandeRepository;
        this.messageService = messageService;
        this.donRepository = donRepository;
        this.notificationService = notificationService;
        this.verrous = verrous;
    }

    /** The donor accepted: the conversation opens and the handover follow-up clock starts. */
    public Chat marquerAcceptee(Demande demande) {
        Chat chat = createChatIfNotExists(demande);
        chat.setAcceptedAt(LocalDateTime.now());
        return chatRepository.save(chat);
    }

    public Chat createChatIfNotExists(Demande demande) {
        return chatRepository.findByDemande(demande).orElseGet(() -> {
            Chat chat = new Chat();
            chat.setDemande(demande);
            chat.setDonateur(demande.getDon().getDonateur());
            chat.setBeneficiaire(demande.getBeneficiaire());
            // Start "read up to now": only messages sent from here on can be unread.
            LocalDateTime now = LocalDateTime.now();
            chat.setDonateurLuJusqua(now);
            chat.setBeneficiaireLuJusqua(now);
            return chatRepository.save(chat);
        });
    }

    /**
     * Returns the chat attached to a request, creating it on first access.
     * Only the donor and the beneficiary of that request may open it.
     */
    public Chat getByDemandeIdFor(Long demandeId, User user) {
        Demande demande = demandeRepository.findById(demandeId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Demande introuvable"));
        if (demande.getDon() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Aucune conversation pour une demande générale");
        }
        boolean participant = demande.getBeneficiaire().getId().equals(user.getId())
            || demande.getDon().getDonateur().getId().equals(user.getId());
        if (!participant) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès interdit");
        }
        Chat chat = createChatIfNotExists(demande);
        // Re-opening a conversation you hid makes it visible again.
        if (isDonateur(chat, user) && chat.isHiddenForDonateur()) {
            chat.setHiddenForDonateur(false);
            chatRepository.save(chat);
        } else if (isBeneficiaire(chat, user) && chat.isHiddenForBeneficiaire()) {
            chat.setHiddenForBeneficiaire(false);
            chatRepository.save(chat);
        }
        return chat;
    }

    /** Loads a chat and checks that the user takes part in it. */
    public Chat getForParticipant(Long chatId, User user) {
        Chat chat = chatRepository.findById(chatId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation introuvable"));
        if (!isDonateur(chat, user) && !isBeneficiaire(chat, user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès interdit");
        }
        return chat;
    }

    public static final int DAYS_AFTER_HANDOVER = 7;

    /** People may write once the donor accepted, until a few days after the handover. */
    public static boolean isOpen(Chat chat) {
        return chat.getDemande() != null && chat.getDemande().getStatut() == StatutDemande.APPROUVEE
            && !chat.getDonateur().isDeleted() && !chat.getBeneficiaire().isDeleted()
            && (chat.getCompletedAt() == null || chat.getCompletedAt().isAfter(LocalDateTime.now().minusDays(DAYS_AFTER_HANDOVER)));
    }

    /** The user opened the conversation: everything sent so far is read. */
    @Transactional
    public void markRead(Chat chat, User user) {
        chat.marquerLu(user, LocalDateTime.now());
        chatRepository.save(chat);
    }

    public List<Chat> getUserChats(User user) {
        return chatRepository.findByDonateurOrBeneficiaireOrderByCreatedAtDesc(user, user).stream()
            .filter(chat -> isDonateur(chat, user) ? !chat.isHiddenForDonateur() : !chat.isHiddenForBeneficiaire())
            .toList();
    }

    /** Hides the chat for this user; once both sides hid it, it is deleted for good. */
    @Transactional
    public void hideChatForUser(Chat chat, User user) {
        if (isDonateur(chat, user)) {
            chat.setHiddenForDonateur(true);
        }
        if (isBeneficiaire(chat, user)) {
            chat.setHiddenForBeneficiaire(true);
        }
        if (chat.isHiddenForDonateur() && chat.isHiddenForBeneficiaire()) {
            messageService.deleteConversation(chat);
            chatRepository.delete(chat);
        } else {
            chatRepository.save(chat);
        }
    }

    /**
     * Donor ("j'ai remis l'article") and beneficiary ("j'ai bien reçu") each confirm.
     * When both did, the don is marked DISTRIBUE and the exchange is complete.
     */
    @Transactional
    public Chat confirmHandover(Chat chat, User user) {
        verrous.prendre(chat);
        Demande demande = chat.getDemande();
        if (demande == null || demande.getStatut() != StatutDemande.APPROUVEE || demande.getDon() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "La remise ne peut être confirmée qu'après l'acceptation de la demande");
        }
        if (chat.getCompletedAt() != null) {
            return chat;
        }
        Don don = demande.getDon();
        String article = don.getArticleNom();

        if (isDonateur(chat, user) && !chat.isDonateurConfirmed()) {
            chat.setDonateurConfirmed(true);
            if (!chat.isBeneficiaireConfirmed()) {
                notificationService.create(chat.getBeneficiaire(), TypeNotification.REMISE, "/beneficiaire/chat/" + demande.getId(),
                    user.getPrenom() + " indique vous avoir remis « " + article + " ». Merci de confirmer la réception dans Messages.");
            }
        } else if (isBeneficiaire(chat, user) && !chat.isBeneficiaireConfirmed()) {
            chat.setBeneficiaireConfirmed(true);
            if (!chat.isDonateurConfirmed()) {
                notificationService.create(chat.getDonateur(), TypeNotification.REMISE, "/donateur/chat/" + demande.getId(),
                    user.getPrenom() + " confirme avoir bien reçu « " + article + " ». Merci de confirmer la remise dans Messages.");
            }
        }
        if (chat.getFirstConfirmationAt() == null) {
            chat.setFirstConfirmationAt(LocalDateTime.now());
        }
        if (chat.isDonateurConfirmed() && chat.isBeneficiaireConfirmed()) {
            chat.setCompletedAt(LocalDateTime.now());
            chat.clearPositions();   // privacy: locations are no longer needed
            don.setStatut(StatutDon.DISTRIBUE);
            don.setDateRemise(chat.getCompletedAt());
            donRepository.save(don);
            String done = "La remise de « " + article + " » est terminée. Merci pour ce beau geste.";
            notificationService.create(chat.getDonateur(), TypeNotification.REMISE, "/donateur/chat/" + demande.getId(), done);
            notificationService.create(chat.getBeneficiaire(), TypeNotification.REMISE, "/beneficiaire/chat/" + demande.getId(), done);
        }
        return chatRepository.save(chat);
    }

    // ── Handover location (opt-in) ────────────────────────────────────────────

    private static boolean meetingEnabled(Chat chat) {
        return chat.getDemande() != null && chat.getDemande().getStatut() == StatutDemande.APPROUVEE
            && chat.getCompletedAt() == null;
    }

    public MeetingDTO getMeeting(Chat chat, User user) {
        boolean donor = isDonateur(chat, user);
        MeetingDTO.Position donorPos = chat.getDonateurLat() == null ? null
            : new MeetingDTO.Position(chat.getDonateurLat(), chat.getDonateurLng(), chat.getDonateurPositionAt());
        MeetingDTO.Position familyPos = chat.getBeneficiaireLat() == null ? null
            : new MeetingDTO.Position(chat.getBeneficiaireLat(), chat.getBeneficiaireLng(), chat.getBeneficiairePositionAt());

        // Regions give an estimate before anyone shares a position. Each person is placed in
        // their own region; the item's region only stands in when the donor's is unknown.
        String articleRegion = chat.getDemande() != null && chat.getDemande().getDon() != null
            ? Regions.governorate(chat.getDemande().getDon().getRegionDisponibilite()).orElse(null) : null;
        String donorRegion = Regions.governorate(chat.getDonateur().getRegion()).orElse(articleRegion);
        String familyRegion = Regions.governorate(chat.getBeneficiaire().getRegion()).orElse(null);

        MeetingDTO.Position me = donor ? donorPos : familyPos;
        MeetingDTO.Position other = donor ? familyPos : donorPos;
        User otherUser = donor ? chat.getBeneficiaire() : chat.getDonateur();
        Double distance = (me != null && other != null) ? haversineKm(me.lat(), me.lng(), other.lat(), other.lng()) : null;

        boolean enabled = meetingEnabled(chat);
        return new MeetingDTO(enabled,
            enabled ? me : null, enabled ? other : null,
            otherUser.getPrenom(),
            donor ? donorRegion : familyRegion,
            donor ? familyRegion : donorRegion,
            articleRegion,
            enabled ? distance : null);
    }

    @Transactional
    public MeetingDTO sharePosition(Chat chat, User user, Double lat, Double lng) {
        verrous.prendre(chat);
        if (!meetingEnabled(chat)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "La position ne peut être partagée qu'une fois la demande acceptée, avant la remise.");
        }
        if (lat == null || lng == null || !Double.isFinite(lat) || !Double.isFinite(lng)
            || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Position invalide.");
        }
        // Never keep more precision than ~10 m.
        double rLat = Math.round(lat * 10_000d) / 10_000d;
        double rLng = Math.round(lng * 10_000d) / 10_000d;
        if (isDonateur(chat, user)) chat.setDonateurPosition(rLat, rLng);
        else chat.setBeneficiairePosition(rLat, rLng);
        chatRepository.save(chat);
        return getMeeting(chat, user);
    }

    @Transactional
    public MeetingDTO clearPosition(Chat chat, User user) {
        if (isDonateur(chat, user)) chat.setDonateurPosition(null, null);
        else chat.setBeneficiairePosition(null, null);
        chatRepository.save(chat);
        return getMeeting(chat, user);
    }

    /** Great-circle distance in km. */
    static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10d) / 10d;
    }

    private static boolean isDonateur(Chat chat, User user) {
        return chat.getDonateur() != null && chat.getDonateur().getId().equals(user.getId());
    }

    private static boolean isBeneficiaire(Chat chat, User user) {
        return chat.getBeneficiaire() != null && chat.getBeneficiaire().getId().equals(user.getId());
    }
}
