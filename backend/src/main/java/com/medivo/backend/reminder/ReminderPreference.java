package com.medivo.backend.reminder;

import com.medivo.backend.user.User;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "reminder_preferences",
        indexes = {
                @Index(name = "idx_reminder_patient_id", columnList = "patient_id")
        }
)
public class ReminderPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false, unique = true)
    private User patient;

    @Enumerated(EnumType.STRING)
    @Column(name = "reminder_mode", nullable = false, length = 20)
    private ReminderMode reminderMode = ReminderMode.NOTIFICATION;

    @Column(name = "preferred_language", length = 10)
    private String preferredLanguage = "en";

    @Column(name = "max_snooze_count")
    private Integer maxSnoozeCount = 3;

    @Column(name = "snooze_interval_minutes")
    private Integer snoozeIntervalMinutes = 10;

    @Column(name = "response_window_minutes")
    private Integer responseWindowMinutes = 120;

    @Column(name = "voice_enabled", nullable = false)
    private Boolean voiceEnabled = false;

    @Column(name = "hands_free_mode")
    private Boolean handsFreeModeEnabled = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // --- Getters ---
    public Long getId() { return id; }
    public User getPatient() { return patient; }
    public ReminderMode getReminderMode() { return reminderMode; }
    public String getPreferredLanguage() { return preferredLanguage; }
    public Integer getMaxSnoozeCount() { return maxSnoozeCount; }
    public Integer getSnoozeIntervalMinutes() { return snoozeIntervalMinutes; }
    public Integer getResponseWindowMinutes() { return responseWindowMinutes; }
    public Boolean getVoiceEnabled() { return voiceEnabled; }
    public Boolean getHandsFreeModeEnabled() { return handsFreeModeEnabled; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    // --- Setters ---
    public void setPatient(User patient) { this.patient = patient; }
    public void setReminderMode(ReminderMode reminderMode) { this.reminderMode = reminderMode; }
    public void setPreferredLanguage(String preferredLanguage) { this.preferredLanguage = preferredLanguage; }
    public void setMaxSnoozeCount(Integer maxSnoozeCount) { this.maxSnoozeCount = maxSnoozeCount; }
    public void setSnoozeIntervalMinutes(Integer snoozeIntervalMinutes) { this.snoozeIntervalMinutes = snoozeIntervalMinutes; }
    public void setResponseWindowMinutes(Integer responseWindowMinutes) { this.responseWindowMinutes = responseWindowMinutes; }
    public void setVoiceEnabled(Boolean voiceEnabled) { this.voiceEnabled = voiceEnabled; }
    public void setHandsFreeModeEnabled(Boolean handsFreeModeEnabled) { this.handsFreeModeEnabled = handsFreeModeEnabled; }
}
