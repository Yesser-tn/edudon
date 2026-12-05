package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;

import com.edudon.model.enums.TypeNotification;
import com.edudon.repository.UserRepository;

class NouveauxMembresServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final NouveauxMembresService service = new NouveauxMembresService(users, notifications);
    private final LocalDateTime now = LocalDateTime.of(2026, 12, 5, 9, 0);

    @Test
    void oneSummaryForAllNewMembers() {
        when(users.countByDeletedFalseAndRole_NomNotAndCreatedAtAfter("ADMIN", now.minusDays(1))).thenReturn(3L);

        assertEquals(3, service.resumer(now));
        verify(notifications).notifierAdmins(TypeNotification.INFO, "/admin/users",
            "3 nouveaux membres se sont inscrits depuis hier.");
    }

    @Test
    void nothingWhenNobodyJoined() {
        when(users.countByDeletedFalseAndRole_NomNotAndCreatedAtAfter(eq("ADMIN"), any())).thenReturn(0L);

        assertEquals(0, service.resumer(now));
        verify(notifications, never()).notifierAdmins(any(), anyString(), anyString());
    }
}
