package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.edudon.model.Chat;
import com.edudon.model.User;
import com.edudon.repository.ChatRepository;
import com.edudon.repository.MessageRepository;

class MessageReminderServiceTest {

    private final MessageRepository messages = mock(MessageRepository.class);
    private final ChatRepository chats = mock(ChatRepository.class);
    private final EmailService email = mock(EmailService.class);
    private final MessageReminderService service = new MessageReminderService(messages, chats, email);

    private final LocalDateTime now = LocalDateTime.of(2026, 12, 2, 12, 0);
    private User donor;
    private User receiver;
    private Chat chat;

    @BeforeEach
    void setUp() {
        donor = Fixtures.user(1, "Sami");
        receiver = Fixtures.user(2, "Lina");
        chat = Fixtures.chat(Fixtures.demande(7, Fixtures.don(donor, "Cartable"), receiver));
    }

    private void lastMessage(User from, int minutesAgo) {
        when(messages.findTopByChatOrderByCreatedAtDesc(chat))
            .thenReturn(Optional.of(Fixtures.message(chat, from, "Bonjour", now.minusMinutes(minutesAgo))));
    }

    @Test
    void emailsTheDonorOnceAboutAnUnreadMessage() {
        lastMessage(receiver, 45);

        assertTrue(service.remindIfNeeded(chat, now));
        verify(email).sendNotification(eq("sami@example.test"), anyString(), anyString(), anyList(),
            eq("Répondre"), eq("/donateur/messages/7"));
        assertEquals(now, chat.getDonateurRappelAt());

        // Next run: same message, already reminded.
        assertFalse(service.remindIfNeeded(chat, now.plusMinutes(10)));
    }

    @Test
    void linksTheBeneficiaryToTheirOwnSpace() {
        lastMessage(donor, 45);

        assertTrue(service.remindIfNeeded(chat, now));
        verify(email).sendNotification(eq("lina@example.test"), anyString(), anyString(), anyList(),
            anyString(), eq("/beneficiaire/messages/7"));
    }

    @Test
    void waitsWhileTheMessageIsFresh() {
        lastMessage(receiver, MessageReminderService.UNREAD_MINUTES - 5);
        assertFalse(service.remindIfNeeded(chat, now));
        verifyNoEmail();
    }

    @Test
    void staysQuietWhenAlreadyRead() {
        lastMessage(receiver, 45);
        chat.setDonateurLuJusqua(now.minusMinutes(40));
        assertFalse(service.remindIfNeeded(chat, now));
        verifyNoEmail();
    }

    @Test
    void neverEmailsAboutAHiddenConversationOrADeletedAccount() {
        lastMessage(receiver, 45);
        chat.setHiddenForDonateur(true);
        assertFalse(service.remindIfNeeded(chat, now));

        chat.setHiddenForDonateur(false);
        donor.setDeleted(true);
        assertFalse(service.remindIfNeeded(chat, now));
        verifyNoEmail();
        assertNull(chat.getDonateurRappelAt());
    }

    @Test
    void remindsAgainForANewMessageAfterAReminder() {
        lastMessage(receiver, 45);
        chat.setDonateurRappelAt(now.minusMinutes(60));   // reminded about an older message
        assertTrue(service.remindIfNeeded(chat, now));
    }

    private void verifyNoEmail() {
        verify(email, never()).sendNotification(any(), any(), any(), any(), any(), any());
    }
}
