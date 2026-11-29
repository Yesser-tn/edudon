package com.smartschool.donate.dto;

import java.time.LocalDateTime;

import com.smartschool.donate.model.Notification;
import com.smartschool.donate.model.enums.TypeNotification;
import com.smartschool.donate.service.Traductions;

/** A notification worded in the reader's language (it is stored in French). */
public record NotificationDTO(Long id, String message, boolean read, LocalDateTime createdAt,
                              TypeNotification type, String lien) {
    public static NotificationDTO of(Notification n, String langue) {
        return new NotificationDTO(n.getId(), Traductions.dans(langue, n.getMessage()), n.isRead(),
            n.getCreatedAt(), n.getType(), n.getLien());
    }
}
