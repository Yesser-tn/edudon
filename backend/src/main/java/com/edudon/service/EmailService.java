package com.edudon.service;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import com.edudon.model.User;
import com.edudon.repository.UserRepository;
import org.springframework.core.io.ClassPathResource;
import jakarta.mail.internet.MimeMessage;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    /** Notification emails are sent off the request thread so a slow SMTP never blocks the user. */
    private final ExecutorService notificationSender = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "email-notifications");
        t.setDaemon(true);
        return t;
    });

    private final JavaMailSender mailSender;
    private final UserRepository userRepository;

    @org.springframework.beans.factory.annotation.Value("${MAIL_FROM:}")
    private String mailFrom;

    @org.springframework.beans.factory.annotation.Value("${spring.mail.username:}")
    private String mailUsername;

    /** Never an address we don't own: the configured one, else the account that sends. */
    private String sender() {
        return !mailFrom.isBlank() ? mailFrom : !mailUsername.isBlank() ? mailUsername : "no-reply@edudon.local";
    }

    @org.springframework.beans.factory.annotation.Value("${APP_BASE_URL:http://localhost:4200}")
    private String appBaseUrl;

    public EmailService(JavaMailSender mailSender, UserRepository userRepository) {
        this.mailSender = mailSender;
        this.userRepository = userRepository;
    }

    public void sendVerificationCode(String toEmail, String code, String langue) {
        String box = "<p dir=\"ltr\" style=\"margin:8px 0 22px; text-align:center;\"><span style=\"display:inline-block; "
            + "padding:14px 26px; border-radius:12px; background:#f0fdf4; border:1px solid #bbf7d0; color:#14532d; "
            + "font:700 30px 'Courier New', monospace; letter-spacing:8px;\">" + escape(code) + "</span></p>";
        sendNow(toEmail, langue, "EduDon — Vérification de votre adresse email", "Vérifiez votre adresse email",
            paragraph(langue, "Merci de vous être inscrit sur EduDon. Voici le code pour activer votre compte :") + box
            + paragraph(langue, "Ce code est valable 10 minutes. Ne le partagez avec personne.")
            + paragraph(langue, "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email."));
    }

    public void sendPasswordResetLink(String toEmail, String token, String langue) {
        String url = appBaseUrl.replaceAll("/+$", "") + "/reset-password?token=" + token;
        // In the background: the answer must not take longer when the account exists.
        notificationSender.submit(() -> {
            try {
                sendNow(toEmail, langue, "EduDon — Réinitialisation de votre mot de passe", "Réinitialisation du mot de passe",
            paragraph(langue, "Cliquez sur le bouton pour choisir un nouveau mot de passe.")
            + button(url, Traductions.dans(langue, "Choisir un nouveau mot de passe"))
            + paragraph(langue, "Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :")
            + "<p dir=\"ltr\" style=\"font-size:12px; word-break:break-all;\"><a href=\"" + escape(url) + "\">" + escape(url) + "</a></p>"
            + paragraph(langue, "Ce lien est valable 15 minutes et ne sert qu'une fois.")
            + paragraph(langue, "Si vous n'avez pas demandé ce changement, ignorez cet email : votre mot de passe ne change pas."));
            } catch (Exception e) {
                log.warn("Password reset email failed: {}", e.getMessage());
            }
        });
    }

    /** Sends at once and throws when it fails: the caller decides what to tell the member. */
    private void sendNow(String toEmail, String langue, String subject, String heading, String body) {
        try {
            send(toEmail, Traductions.dans(langue, subject), page(langue, heading, body));
        } catch (Exception e) {
            throw new IllegalStateException("Email not sent: " + e.getMessage(), e);
        }
    }

    private void send(String toEmail, String subject, String html) throws Exception {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom(sender(), "EduDon");
        helper.setTo(toEmail);
        helper.setSubject(subject.replaceAll("[\\r\\n]+", " "));
        helper.setText(html, true);
        helper.addInline("logoImage", new ClassPathResource("static/images/logo.png"));
        mailSender.send(message);
    }

    // ── Notification emails (thank-you notes, alerts…) ───────────────────────

    /**
     * Sends a short notification email in the background. Never throws: a missing SMTP
     * configuration or a delivery failure is only logged, the in-app notification remains.
     *
     * @param paragraphs plain text, escaped here
     * @param ctaPath    app path such as "/donateur/dashboard" (may be null)
     */
    public void sendNotification(String toEmail, String subject, String heading, java.util.List<String> paragraphs,
                                 String ctaLabel, String ctaPath) {
        if (toEmail == null || toEmail.isBlank()) return;
        afterCommit(() -> notificationSender.submit(() -> {
            try {
                String langue = userRepository.findByEmail(toEmail).map(User::getLangue).orElse(Traductions.FR);
                StringBuilder body = new StringBuilder();
                paragraphs.forEach(p -> body.append(paragraph(langue, p)));
                if (ctaLabel != null && ctaPath != null) {
                    body.append(button(appBaseUrl.replaceAll("/+$", "") + ctaPath, Traductions.dans(langue, ctaLabel)));
                }
                send(toEmail, withoutIsolates(Traductions.dans(langue, subject)), page(langue, heading, body.toString()));
            } catch (Exception e) {
                log.warn("Notification email not sent ({}): {}", subject, e.getMessage());
            }
        }));
    }

    /**
     * Inside a transaction, waits until it is committed: an email never announces something
     * that was rolled back, and a job that fails is not retried with a second copy already sent.
     */
    private static void afterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    // ── Layout ───────────────────────────────────────────────────────────────

    private static String paragraph(String langue, String text) {
        return "<p dir=\"auto\" style=\"margin:0 0 14px; font-size:15px; color:#374151; line-height:1.65;\">"
            + escape(Traductions.dans(langue, text)).replace("\n", "<br/>") + "</p>";
    }

    private static String button(String url, String label) {
        return "<p style=\"margin:24px 0 18px; text-align:center;\"><a href=\"" + escape(url) + "\" "
            + "style=\"display:inline-block; background:#2e7d32; color:#ffffff; text-decoration:none; "
            + "padding:12px 26px; border-radius:999px; font-weight:600; font-size:14px;\">" + escape(label) + "</a></p>";
    }

    private static String page(String langue, String heading, String body) {
        return """
            <!DOCTYPE html>
            <html lang="%s" dir="%s"><head><meta charset="UTF-8"/></head>
            <body style="margin:0; padding:0; background:#f0f4f8; font-family:'Segoe UI', Tahoma, Arial, sans-serif;">
              <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="background:#f0f4f8; padding:32px 0;">
                <tr><td align="center">
                  <table width="560" cellpadding="0" cellspacing="0" border="0"
                         style="max-width:560px; background:#ffffff; border-radius:16px; overflow:hidden;">
                    <tr><td style="background:#2e7d32; padding:24px; text-align:center;">
                      <img src="cid:logoImage" width="48" alt="" style="display:block; margin:0 auto 8px; border-radius:10px;"/>
                      <span style="font-size:20px; font-weight:700; color:#ffffff;">EduDon</span>
                    </td></tr>
                    <tr><td style="padding:32px 40px 20px;">
                      <h1 style="margin:0 0 18px; font-size:20px; color:#14532d;">%s</h1>
                      %s
                    </td></tr>
                    <tr><td style="padding:16px 40px 28px; text-align:center; font-size:12px; color:#6b7280; line-height:1.6;">
                      %s<br/>%s
                    </td></tr>
                  </table>
                </td></tr>
              </table>
            </body></html>
            """.formatted(langue, Traductions.AR.equals(langue) ? "rtl" : "ltr",
                escape(Traductions.dans(langue, heading)), body,
                escape(Traductions.dans(langue, "Vous recevez cet email car vous êtes membre d'EduDon.")),
                escape(Traductions.dans(langue, "Cet email a été envoyé automatiquement, merci de ne pas y répondre.")));
    }

    /** Some mail clients show these invisible characters as boxes in the subject. */
    private static String withoutIsolates(String s) {
        return s.replace("\u2068", "").replace("\u2069", "");
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }
}
