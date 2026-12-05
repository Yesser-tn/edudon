package com.edudon.dto;

import java.time.LocalDateTime;

import com.edudon.model.Notification;
import com.edudon.model.enums.TypeNotification;
import com.edudon.service.Traductions;

/** A notification worded in the reader's language (it is stored in French). */
public record NotificationDTO(Long id, String message, boolean read, LocalDateTime createdAt,
                              TypeNotification type, String lien) {
    public static NotificationDTO of(Notification n, String langue) {
        return new NotificationDTO(n.getId(), Traductions.dans(langue, n.getMessage()), n.isRead(),
            n.getCreatedAt(), n.getType(), n.getLien());
    }
}
