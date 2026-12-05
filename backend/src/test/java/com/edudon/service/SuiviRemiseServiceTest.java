package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.edudon.model.Chat;
import com.edudon.model.User;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.ChatRepository;

class SuiviRemiseServiceTest {

    private final NotificationService notifications = mock(NotificationService.class);
    private final EmailService email = mock(EmailService.class);
    private final SuiviRemiseService service = new SuiviRemiseService(mock(ChatRepository.class), notifications, email);

    private final LocalDateTime now = LocalDateTime.of(2026, 12, 2, 12, 0);
    private User donor;
    private User lina;
    private Chat chat;

    @BeforeEach
    void setUp() {
        donor = Fixtures.user(1, "Sami");
        lina = Fixtures.user(2, "Lina");
        var demande = Fixtures.demande(7, Fixtures.don(donor, "Cartable"), lina);
        demande.setStatut(StatutDemande.APPROUVEE);
        chat = Fixtures.chat(demande);
    }

    @Test
    void nothingDuringTheFirstWeek() {
        chat.setAcceptedAt(now.minusDays(6));
        assertEquals(0, service.suivre(chat, now));
    }

    @Test
    void afterAWeekBothAreAskedOnce() {
        chat.setAcceptedAt(now.minusDays(8));

        assertEquals(2, service.suivre(chat, now));
        verify(email).sendNotification(eq("sami@example.test"), anyString(), anyString(), anyList(), anyString(), eq("/donateur/messages/7"));
        verify(email).sendNotification(eq("lina@example.test"), anyString(), anyString(), anyList(), anyString(), eq("/beneficiaire/messages/7"));
        assertNotNull(chat.getRelanceRemiseAt());

        assertEquals(0, service.suivre(chat, now.plusHours(1)), "never twice");
    }

    @Test
    void afterTwoWeeksTheDonorIsOfferedToProposeTheItemAgain() {
        chat.setAcceptedAt(now.minusDays(15));
        chat.setRelanceRemiseAt(now.minusDays(8));

        assertEquals(1, service.suivre(chat, now));
        verify(email).sendNotification(eq("sami@example.test"), eq("« Cartable » attend toujours sa remise"),
            anyString(), anyList(), anyString(), eq("/donateur/messages/7"));
        verify(notifications).notifierAdmins(eq(TypeNotification.REMISE), eq("/admin/demandes"),
            org.mockito.ArgumentMatchers.startsWith("Remise bloquée depuis deux semaines : « Cartable »"));
        assertEquals(0, service.suivre(chat, now.plusHours(1)), "never twice");
    }

    @Test
    void whenOnlyTheDonorConfirmedTheBeneficiaryIsAskedToConfirm() {
        chat.setAcceptedAt(now.minusDays(20));
        chat.setDonateurConfirmed(true);
        chat.setFirstConfirmationAt(now.minusDays(8));

        assertEquals(1, service.suivre(chat, now));
        verify(notifications).create(eq(lina), eq(TypeNotification.REMISE), eq("/beneficiaire/messages/7"),
            eq("Sami indique vous avoir remis « Cartable ». Merci de confirmer la réception dans Messages."));
        assertEquals(0, service.suivre(chat, now.plusDays(3)), "never twice");
    }

    @Test
    void aRecentConfirmationIsLeftAlone() {
        chat.setAcceptedAt(now.minusDays(20));
        chat.setBeneficiaireConfirmed(true);
        chat.setFirstConfirmationAt(now.minusDays(2));
        assertEquals(0, service.suivre(chat, now));
    }
}
