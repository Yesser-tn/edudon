package com.edudon.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.edudon.repository.UserRepository;

class EmailServiceTest {

    private final JavaMailSender mail = mock(JavaMailSender.class);
    private final UserRepository users = mock(UserRepository.class);
    private final EmailService service = new EmailService(mail, users);

    @AfterEach
    void clear() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void insideATransactionTheEmailWaitsForTheCommit() {
        TransactionSynchronizationManager.initSynchronization();

        service.sendNotification("lina@example.test", "Sujet", "Titre", List.of("Bonjour"), null, null);

        List<TransactionSynchronization> pending = TransactionSynchronizationManager.getSynchronizations();
        assertEquals(1, pending.size());
        verifyNoInteractions(users);   // nothing started yet: a rollback sends nothing

        pending.get(0).afterCommit();
        verify(users, timeout(2000)).findByEmail("lina@example.test");
    }

    @Test
    void outsideATransactionItGoesStraightAway() {
        service.sendNotification("lina@example.test", "Sujet", "Titre", List.of("Bonjour"), null, null);
        verify(users, timeout(2000)).findByEmail("lina@example.test");
    }
}
