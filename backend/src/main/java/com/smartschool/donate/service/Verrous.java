package com.smartschool.donate.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.smartschool.donate.model.Chat;
import com.smartschool.donate.model.Demande;
import com.smartschool.donate.model.Don;

import jakarta.persistence.EntityManager;

/**
 * Makes actions on the same row wait for each other until the transaction ends, then reads it
 * again. Plain SQL on purpose: refresh(entity, PESSIMISTIC_WRITE) did not hold here under load.
 */
@Component
@Transactional(propagation = Propagation.MANDATORY)
public class Verrous {

    private final EntityManager em;

    public Verrous(EntityManager em) {
        this.em = em;
    }

    public void prendre(Don don) {
        lock("dons", don.getId(), don);
    }

    public void prendre(Demande demande) {
        lock("demandes", demande.getId(), demande);
    }

    public void prendre(Chat chat) {
        lock("chats", chat.getId(), chat);
    }

    private void lock(String table, Long id, Object entity) {
        em.createNativeQuery("SELECT id FROM " + table + " WHERE id = :id FOR UPDATE").setParameter("id", id).getResultList();
        em.refresh(entity);
    }
}
