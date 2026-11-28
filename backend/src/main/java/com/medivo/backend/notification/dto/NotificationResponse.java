package com.medivo.backend.notification.dto;

import com.medivo.backend.notification.NotificationType;
import java.time.LocalDateTime;

public class NotificationResponse {

    private Long id;
    private NotificationType notificationType;
    private String title;
    private String message;
    private Long referenceId;
    private Boolean isRead;
    private LocalDateTime createdAt;

    public NotificationResponse() {}

    public NotificationResponse(Long id, NotificationType notificationType,
                                 String title, String message, Long referenceId,
                                 Boolean isRead, LocalDateTime createdAt) {
        this.id = id;
        this.notificationType = notificationType;
        this.title = title;
        this.message = message;
        this.referenceId = referenceId;
        this.isRead = isRead;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public NotificationType getNotificationType() { return notificationType; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public Long getReferenceId() { return referenceId; }
    public Boolean getIsRead() { return isRead; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
