package com.smartschool.donate.model;

import com.smartschool.donate.model.enums.TypeNotification;
import com.fasterxml.jackson.annotation.JsonIgnore;

import java.time.LocalDateTime;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;

@Entity
@jakarta.persistence.Table(name = "notifications")
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JsonIgnore
    private User user;

    @jakarta.persistence.Column(length = 1000)
    private String message;

    private boolean read = false;

    private LocalDateTime createdAt;
    private boolean archived = false;

    @jakarta.persistence.Enumerated(jakarta.persistence.EnumType.STRING)
    private TypeNotification type = TypeNotification.INFO;

    /** In-app path to open when the notification is clicked (null = none). */
    @jakarta.persistence.Column(length = 500)
    private String lien;

    @PrePersist
    public void prePersist() {
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public boolean isRead() {
        return read;
    }

    public void setRead(boolean read) {
        this.read = read;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public TypeNotification getType() { return type != null ? type : TypeNotification.INFO; }
    public void setType(TypeNotification type) { this.type = type; }
    public String getLien() { return lien; }
    public void setLien(String lien) { this.lien = lien; }

    public boolean isArchived() {
        return archived;
    }

    public void setArchived(boolean archived) {
        this.archived = archived;
    }
    
}
