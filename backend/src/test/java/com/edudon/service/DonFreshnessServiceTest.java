package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.edudon.model.Don;
import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.DonRepository;

class DonFreshnessServiceTest {

    private final DonRepository dons = mock(DonRepository.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final EmailService email = mock(EmailService.class);
    private final DonFreshnessService service = new DonFreshnessService(dons, notifications, email);

    @Test
    void asksTheDonorAndRemembersItAsked() {
        Don don = Fixtures.don(Fixtures.user(1, "Sami"), "Cartable");
        when(dons.findNeedingAvailabilityCheck(any())).thenReturn(List.of(don));

        service.askDonorsToConfirm();

        verify(notifications).create(eq(don.getDonateur()), eq(TypeNotification.DISPONIBILITE), eq("/donateur/mes-dons"), anyString());
        verify(email).sendNotification(eq("sami@example.test"), anyString(), anyString(), anyList(), anyString(), eq("/donateur/mes-dons"));
        assertNotNull(don.getRappelDisponibiliteAt(), "without this mark the donor would be asked every hour");
        verify(dons).saveAll(List.of(don));
    }
}
