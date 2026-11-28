package com.medivo.backend.notification;

import com.medivo.backend.notification.dto.NotificationResponse;
import com.medivo.backend.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public void createNotification(User user, NotificationType type,
                                    String title, String message, Long referenceId) {
        NotificationLog log = new NotificationLog();
        log.setUser(user);
        log.setNotificationType(type);
        log.setTitle(title);
        log.setMessage(message);
        log.setReferenceId(referenceId);
        log.setIsRead(false);
        notificationRepository.save(log);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getNotifications(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUnreadNotifications(User user) {
        return notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(user.getId())
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getUnreadCount(User user) {
        long count = notificationRepository.countByUserIdAndIsReadFalse(user.getId());
        return Map.of("unreadCount", count);
    }

    @Transactional
    public void markAsRead(User user, Long notificationId) {
        NotificationLog log = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Notification not found"));
        if (!log.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("This notification does not belong to you");
        }
        log.setIsRead(true);
        notificationRepository.save(log);
    }

    @Transactional
    public void markAllAsRead(User user) {
        List<NotificationLog> unread = notificationRepository
                .findByUserIdAndIsReadFalseOrderByCreatedAtDesc(user.getId());
        for (NotificationLog log : unread) {
            log.setIsRead(true);
        }
        notificationRepository.saveAll(unread);
    }

    private NotificationResponse mapToResponse(NotificationLog log) {
        return new NotificationResponse(
                log.getId(),
                log.getNotificationType(),
                log.getTitle(),
                log.getMessage(),
                log.getReferenceId(),
                log.getIsRead(),
                log.getCreatedAt()
        );
    }
}
