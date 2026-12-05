package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.edudon.model.Demande;
import com.edudon.model.User;

class AttributionServiceTest {

    private final EmailService email = mock(EmailService.class);
    private final AttributionService service = new AttributionService(email);

    @Test
    @SuppressWarnings("unchecked")
    void tellsTheBeneficiaryTheDonIsTheirsAndOpensTheConversation() {
        User lina = Fixtures.user(2, "Lina");
        Demande demande = Fixtures.demande(7, Fixtures.don(Fixtures.user(1, "Sami"), "Cartable"), lina);

        service.annoncer(demande);

        ArgumentCaptor<List<String>> paragraphs = ArgumentCaptor.forClass(List.class);
        verify(email).sendNotification(eq("lina@example.test"), eq("« Cartable » vous est attribué"),
            eq("Bonne nouvelle : le don vous est attribué"), paragraphs.capture(),
            eq("Ouvrir la conversation"), eq("/beneficiaire/messages/7"));
        assertEquals("Bonjour Lina,", paragraphs.getValue().get(0));
        assertEquals("Sami vous a attribué « Cartable ». Il vous est désormais réservé.", paragraphs.getValue().get(1));
    }

    @Test
    void writesInArabicForArabicReaders() {
        assertEquals("«⁨Cartable⁩» أصبح لك", Traductions.dans("ar", "« Cartable » vous est attribué"));
    }

    @Test
    void neverEmailsADeletedAccount() {
        User lina = Fixtures.user(2, "Lina");
        lina.setDeleted(true);
        service.annoncer(Fixtures.demande(7, Fixtures.don(Fixtures.user(1, "Sami"), "Cartable"), lina));
        verify(email, never()).sendNotification(any(), any(), any(), any(), any(), any());
    }
}
