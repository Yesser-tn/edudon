package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import com.edudon.model.Chat;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.User;
import com.edudon.model.enums.StatutDemande;
import com.edudon.model.enums.StatutDon;
import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.ChatRepository;
import com.edudon.repository.DemandeRepository;
import com.edudon.repository.DonRepository;

class RemiseServiceTest {

    private final DemandeRepository demandes = mock(DemandeRepository.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final EmailService email = mock(EmailService.class);
    private final MatchingService matching = mock(MatchingService.class);
    private final RemiseService service = new RemiseService(mock(ChatRepository.class), demandes,
        mock(DonRepository.class), notifications, email, matching, mock(Verrous.class));

    private User donor;
    private User lina;
    private Don don;
    private Demande accepted;
    private Chat chat;

    @BeforeEach
    void setUp() {
        donor = Fixtures.user(1, "Sami");
        lina = Fixtures.user(2, "Lina");
        don = Fixtures.don(donor, "Cartable");
        don.setStatut(StatutDon.ASSIGNE);
        don.setDateConfirmation(LocalDateTime.now().minusDays(40));
        accepted = Fixtures.demande(7, don, lina);
        accepted.setStatut(StatutDemande.APPROUVEE);
        chat = Fixtures.chat(accepted);
        chat.setAcceptedAt(LocalDateTime.now().minusDays(3));
        chat.setDonateurPosition(36.8, 10.1);
    }

    private Demande closedByAssignment(long id, String prenom) {
        Demande d = Fixtures.demande(id, don, Fixtures.user(id, prenom));
        d.setStatut(StatutDemande.REJETEE);
        d.setFermeeParAttribution(true);
        return d;
    }

    @Test
    void theItemIsAvailableAgainAndTheRequestsClosedForItReopen() {
        Demande yassine = closedByAssignment(8, "Yassine");
        Demande refusedByDonor = Fixtures.demande(9, don, Fixtures.user(9, "Amel"));
        refusedByDonor.setStatut(StatutDemande.REJETEE);
        when(demandes.findByDonAndStatutAndArchivedFalse(don, StatutDemande.REJETEE)).thenReturn(List.of(yassine, refusedByDonor));

        service.annuler(chat, lina);

        assertEquals(StatutDemande.ANNULEE, accepted.getStatut());
        assertEquals(StatutDon.DISPONIBLE, don.getStatut());
        assertEquals(chat.getAcceptedAt(), don.getDateConfirmation(), "accepting showed the item was there: not paused at once");
        assertNull(chat.getDonateurLat(), "positions are erased");

        assertEquals(StatutDemande.EN_ATTENTE, yassine.getStatut());
        assertFalse(yassine.isFermeeParAttribution());
        assertEquals(StatutDemande.REJETEE, refusedByDonor.getStatut(), "a request the donor refused stays refused");
        verify(notifications).create(eq(yassine.getBeneficiaire()), eq(TypeNotification.MATCH), eq("/beneficiaire/mes-demandes"), anyString());
        verify(matching, never()).alertFamilies(any());
    }

    @Test
    void whenTheBeneficiaryCancelsTheDonorIsToldByEmail() {
        service.annuler(chat, lina);
        verify(email).sendNotification(eq("sami@example.test"), eq("La remise de « Cartable » est annulée"),
            anyString(), anyList(), eq(RemiseService.VOIR_DONS), eq("/donateur/mes-dons"));
        verify(matching).alertFamilies(don);   // nobody waiting: people with a matching need hear about it
    }

    @Test
    void whenTheDonorCancelsTheBeneficiaryIsToldByEmail() {
        service.annuler(chat, donor);
        verify(notifications).create(eq(lina), eq(TypeNotification.REFUSEE), eq("/beneficiaire/parcourir"), anyString());
        verify(email).sendNotification(eq("lina@example.test"), anyString(), anyString(), anyList(),
            eq("Trouver un article"), eq("/beneficiaire/parcourir"));
    }

    @Test
    void cannotCancelOnceSomeoneConfirmedTheHandover() {
        chat.setDonateurConfirmed(true);
        assertThrows(ResponseStatusException.class, () -> service.annuler(chat, lina));
        assertEquals(StatutDon.ASSIGNE, don.getStatut());
        assertFalse(RemiseService.annulable(chat));
    }

    @Test
    void onlyAnAcceptedHandoverCanBeCancelled() {
        accepted.setStatut(StatutDemande.EN_ATTENTE);
        assertFalse(RemiseService.annulable(chat));
        assertThrows(ResponseStatusException.class, () -> service.annuler(chat, lina));

        accepted.setStatut(StatutDemande.APPROUVEE);
        assertTrue(RemiseService.annulable(chat));
    }
}
