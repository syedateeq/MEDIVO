package com.medivo.backend.reminder.dto;

import com.medivo.backend.reminder.ReminderMode;
import java.time.LocalDateTime;

public class ReminderPreferenceResponse {

    private Long id;
    private Long patientId;
    private ReminderMode reminderMode;
    private String preferredLanguage;
    private Integer maxSnoozeCount;
    private Integer snoozeIntervalMinutes;
    private Integer responseWindowMinutes;
    private Boolean voiceEnabled;
    private LocalDateTime updatedAt;

    public ReminderPreferenceResponse() {}

    public ReminderPreferenceResponse(Long id, Long patientId, ReminderMode reminderMode,
                                       String preferredLanguage, Integer maxSnoozeCount,
                                       Integer snoozeIntervalMinutes, Integer responseWindowMinutes,
                                       Boolean voiceEnabled, LocalDateTime updatedAt) {
        this.id = id;
        this.patientId = patientId;
        this.reminderMode = reminderMode;
        this.preferredLanguage = preferredLanguage;
        this.maxSnoozeCount = maxSnoozeCount;
        this.snoozeIntervalMinutes = snoozeIntervalMinutes;
        this.responseWindowMinutes = responseWindowMinutes;
        this.voiceEnabled = voiceEnabled;
        this.updatedAt = updatedAt;
    }

    public Long getId() { return id; }
    public Long getPatientId() { return patientId; }
    public ReminderMode getReminderMode() { return reminderMode; }
    public String getPreferredLanguage() { return preferredLanguage; }
    public Integer getMaxSnoozeCount() { return maxSnoozeCount; }
    public Integer getSnoozeIntervalMinutes() { return snoozeIntervalMinutes; }
    public Integer getResponseWindowMinutes() { return responseWindowMinutes; }
    public Boolean getVoiceEnabled() { return voiceEnabled; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
