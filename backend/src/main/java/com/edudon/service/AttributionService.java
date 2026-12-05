package com.edudon.service;

import java.util.List;

import org.springframework.stereotype.Service;

import com.edudon.model.Demande;
import com.edudon.model.Don;
import com.edudon.model.User;

/**
 * A don was just assigned to a beneficiary, either because the donor accepted their
 * request or because the donor answered their need with it. The in-app notification
 * is not enough: the beneficiary may not open the app for days, and the item is
 * reserved for them in the meantime. They get one email that leads to the conversation.
 */
@Service
public class AttributionService {

    private final EmailService emailService;

    public AttributionService(EmailService emailService) {
        this.emailService = emailService;
    }

    public void annoncer(Demande demande) {
        Don don = demande.getDon();
        User beneficiaire = demande.getBeneficiaire();
        if (don == null || beneficiaire == null || beneficiaire.isDeleted()) return;

        String donateur = don.getDonateur().getPrenom();
        String article = don.getArticleNom();
        emailService.sendNotification(beneficiaire.getEmail(),
            "« " + article + " » vous est attribué",
            "Bonne nouvelle : le don vous est attribué",
            List.of(
                "Bonjour " + beneficiaire.getPrenom() + ",",
                donateur + " vous a attribué « " + article + " ». Il vous est désormais réservé.",
                "Écrivez-lui dans Messages pour convenir ensemble du lieu et du moment de la remise."),
            "Ouvrir la conversation", "/beneficiaire/messages/" + demande.getId());
    }
}
