package com.edudon.dto;

import java.time.LocalDateTime;

import com.edudon.model.Chat;
import com.edudon.model.Demande;
import com.edudon.model.Message;
import com.edudon.model.Remerciement;
import com.edudon.model.User;

/**
 * What the chat screens need — and nothing more. Returning the JPA entities
 * directly used to expose emails, phone numbers and password-reset tokens.
 */
public record ChatDTO(
    Long id,
    ParticipantDTO donateur,
    ParticipantDTO beneficiaire,
    DemandeSummary demande,
    LocalDateTime createdAt,
    LocalDateTime lastMessageAt,
    String lastMessage,
    boolean donateurConfirmed,
    boolean beneficiaireConfirmed,
    LocalDateTime completedAt,
    RemerciementDTO.View remerciement,
    long nonLus,
    boolean ouvert,            // whether the two people may write
    boolean annulable          // the handover can still be cancelled by either person
) {

    public record ParticipantDTO(Long id, String nom, String prenom, LocalDateTime lastSeen) {
        public static ParticipantDTO of(User u) {
            return u == null ? null : new ParticipantDTO(u.getId(), u.getNom(), u.getPrenom(), u.getLastSeen());
        }
    }

    public record DonSummary(Long id, String articleNom, String photoUrl) {}

    public record DemandeSummary(Long id, String statut, DonSummary don) {
        public static DemandeSummary of(Demande d) {
            if (d == null) return null;
            DonSummary don = null;
            if (d.getDon() != null) {
                String article = d.getDon().getArticleNom();
                don = new DonSummary(d.getDon().getId(), article, d.getDon().getPhotoUrl());
            }
            return new DemandeSummary(d.getId(), d.getStatut() != null ? d.getStatut().name() : null, don);
        }
    }

    /** lu: for a message the viewer sent, whether the other person has seen it. */
    public record MessageView(Long id, String content, LocalDateTime createdAt, Long senderId, ParticipantDTO sender, boolean lu) {
        public static MessageView of(Message m) {
            return of(m, null);
        }

        public static MessageView of(Message m, LocalDateTime autreLuJusqua) {
            Long senderId = m.getSender() != null ? m.getSender().getId() : null;
            boolean lu = autreLuJusqua != null && m.getCreatedAt() != null && !m.getCreatedAt().isAfter(autreLuJusqua);
            return new MessageView(m.getId(), m.getContent(), m.getCreatedAt(), senderId, ParticipantDTO.of(m.getSender()), lu);
        }
    }

    public static ChatDTO of(Chat c, Message last) {
        return of(c, last, null, 0);
    }

    public static ChatDTO of(Chat c, Message last, Remerciement merci, long nonLus) {
        return new ChatDTO(
            c.getId(),
            ParticipantDTO.of(c.getDonateur()),
            ParticipantDTO.of(c.getBeneficiaire()),
            DemandeSummary.of(c.getDemande()),
            c.getCreatedAt(),
            last != null ? last.getCreatedAt() : c.getCreatedAt(),
            last != null ? last.getContent() : null,
            c.isDonateurConfirmed(),
            c.isBeneficiaireConfirmed(),
            c.getCompletedAt(),
            merci != null ? RemerciementDTO.View.of(merci) : null,
            nonLus,
            com.edudon.service.ChatService.isOpen(c),
            com.edudon.service.RemiseService.annulable(c)
        );
    }
}
