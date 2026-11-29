package com.smartschool.donate.service;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.smartschool.donate.model.Chat;
import com.smartschool.donate.model.Message;
import com.smartschool.donate.model.User;
import com.smartschool.donate.repository.ChatRepository;
import com.smartschool.donate.repository.MessageRepository;

/**
 * A message left unread for a while gets one short email, so a handover is never
 * stuck because someone did not open the app. At most one email per new batch of
 * messages, and never for a conversation the person hid.
 */
@Service
public class MessageReminderService {

    private static final Logger log = LoggerFactory.getLogger(MessageReminderService.class);
    static final int UNREAD_MINUTES = 30;
    private static final int LOOKBACK_DAYS = 3;
    private static final int SNIPPET = 140;

    private final MessageRepository messageRepository;
    private final ChatRepository chatRepository;
    private final EmailService emailService;

    public MessageReminderService(MessageRepository messageRepository, ChatRepository chatRepository,
                                  EmailService emailService) {
        this.messageRepository = messageRepository;
        this.chatRepository = chatRepository;
        this.emailService = emailService;
    }

    @Scheduled(fixedDelay = 600_000, initialDelay = 120_000)
    @Transactional
    public void remindUnreadMessages() {
        LocalDateTime now = LocalDateTime.now();
        List<Chat> chats = messageRepository.findChatsWithMessagesBetween(
            now.minusDays(LOOKBACK_DAYS), now.minusMinutes(UNREAD_MINUTES));
        int sent = 0;
        for (Chat chat : chats) {
            if (remindIfNeeded(chat, now)) sent++;
        }
        if (sent > 0) log.info("Sent {} unread-message reminder(s)", sent);
    }

    /** Returns true when an email was sent. Package-visible for tests. */
    boolean remindIfNeeded(Chat chat, LocalDateTime now) {
        Message last = messageRepository.findTopByChatOrderByCreatedAtDesc(chat).orElse(null);
        if (last == null || last.getSender() == null || last.getCreatedAt().isAfter(now.minusMinutes(UNREAD_MINUTES))) {
            return false;   // nothing yet, or still fresh: they may be replying right now
        }
        boolean toDonor = !last.getSender().getId().equals(chat.getDonateur().getId());
        User recipient = toDonor ? chat.getDonateur() : chat.getBeneficiaire();
        LocalDateTime lu = toDonor ? chat.getDonateurLuJusqua() : chat.getBeneficiaireLuJusqua();
        LocalDateTime rappel = toDonor ? chat.getDonateurRappelAt() : chat.getBeneficiaireRappelAt();
        boolean hidden = toDonor ? chat.isHiddenForDonateur() : chat.isHiddenForBeneficiaire();

        if (hidden || recipient.isDeleted()) return false;
        if (lu != null && !lu.isBefore(last.getCreatedAt())) return false;       // already read
        if (rappel != null && !rappel.isBefore(last.getCreatedAt())) return false; // already reminded

        String article = chat.getDemande() != null && chat.getDemande().getDon() != null
            ? chat.getDemande().getDon().getArticleNom() : "votre échange";
        String text = last.getContent().length() > SNIPPET ? last.getContent().substring(0, SNIPPET) + "…" : last.getContent();
        String path = (toDonor ? "/donateur/chat/" : "/beneficiaire/chat/") + chat.getDemande().getId();

        emailService.sendNotification(recipient.getEmail(),
            last.getSender().getPrenom() + " vous a écrit au sujet de « " + article + " »",
            "Un message vous attend",
            List.of(
                "Bonjour " + recipient.getPrenom() + ",",
                last.getSender().getPrenom() + " vous a envoyé un message au sujet de « " + article + " » :",
                "« " + text + " »",
                "Répondez quand vous le pouvez : cela aide à organiser la remise."),
            "Répondre", path);

        if (toDonor) chat.setDonateurRappelAt(now); else chat.setBeneficiaireRappelAt(now);
        chatRepository.save(chat);
        return true;
    }
}
