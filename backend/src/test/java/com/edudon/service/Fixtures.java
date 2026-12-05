package com.edudon.service;

import java.time.LocalDateTime;

import org.springframework.test.util.ReflectionTestUtils;

import com.edudon.model.Chat;
import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.Message;
import com.edudon.model.User;

/** Small in-memory objects for service tests (no database). */
final class Fixtures {

    private Fixtures() {}

    static User user(long id, String prenom) {
        User u = new User();
        ReflectionTestUtils.setField(u, "id", id);
        u.setPrenom(prenom);
        u.setEmail(prenom.toLowerCase() + "@example.test");
        return u;
    }

    static Demande demande(long id, Don don, User beneficiaire) {
        Demande d = new Demande();
        ReflectionTestUtils.setField(d, "id", id);
        d.setDon(don);
        d.setBeneficiaire(beneficiaire);
        return d;
    }

    static Don don(User donateur, String article) {
        Don d = new Don();
        d.setDonateur(donateur);
        d.setArticleNom(article);
        return d;
    }

    static Chat chat(Demande demande) {
        Chat c = new Chat();
        c.setDemande(demande);
        c.setDonateur(demande.getDon().getDonateur());
        c.setBeneficiaire(demande.getBeneficiaire());
        return c;
    }

    static Message message(Chat chat, User sender, String content, LocalDateTime at) {
        Message m = new Message();
        m.setChat(chat);
        m.setSender(sender);
        m.setContent(content);
        ReflectionTestUtils.setField(m, "createdAt", at);
        return m;
    }
}
