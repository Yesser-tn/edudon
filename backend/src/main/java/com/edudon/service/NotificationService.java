package com.edudon.service;

import com.edudon.model.enums.TypeNotification;
import com.edudon.model.Notification;
import com.edudon.model.User;
import com.edudon.repository.NotificationRepository;
import com.edudon.repository.UserRepository;
import org.springframework.stereotype.Service;
import jakarta.transaction.Transactional;

import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository repo;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository repo, UserRepository userRepository) {
        this.repo = repo;
        this.userRepository = userRepository;
    }

    /**
     * Tells every active admin. The admin space is in French only, so these texts need no
     * Arabic version. Links point into the admin space, e.g. "/admin/signalements".
     */
    public void notifierAdmins(TypeNotification type, String lien, String message) {
        for (User admin : userRepository.findByRole_NomAndDeletedFalse("ADMIN")) {
            if (admin.isActif() && !admin.isArchived()) create(admin, type, lien, message);
        }
    }

    public void create(User user, String message) {
        create(user, TypeNotification.INFO, null, message);
    }

    /** @param lien in-app path opened on click, e.g. "/donateur/demandes-recues" (may be null) */
    public void create(User user, TypeNotification type, String lien, String message) {
        Notification n = new Notification();
        n.setUser(user);
        n.setType(type);
        n.setMessage(message);
        n.setLien(lien);
        repo.save(n);
    }

    public void markRead(Long id, User user) {
        Notification notif = repo.findById(id)
            .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.NOT_FOUND, "Notification introuvable"));
        if (!notif.getUser().getId().equals(user.getId())) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "Accès interdit");
        }
        if (!notif.isRead()) {
            notif.setRead(true);
            repo.save(notif);
        }
    }

    public List<Notification> getUnread(User user) {
        return repo.findByUserAndReadFalseOrderByCreatedAtDesc(user);
    }

    public long countUnread(User user) {
        return repo.countByUserAndReadFalse(user);
    }

    @Transactional
    public void markAllAsRead(User user) {
        repo.markAllReadByUser(user);
    }
    public List<Notification> getAll(User user) {
        return repo.findByUserAndArchivedFalseOrderByCreatedAtDesc(user);
    }

    public void deleteNotification(Long id, User user) {
        Notification notif = repo.findById(id)
            .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.NOT_FOUND, "Notification introuvable"));
        if (!notif.getUser().getId().equals(user.getId())) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "Accès interdit");
        }
        notif.setArchived(true);
        repo.save(notif);
    }
}
