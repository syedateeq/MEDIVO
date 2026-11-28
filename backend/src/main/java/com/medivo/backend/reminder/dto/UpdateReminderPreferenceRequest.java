package com.medivo.backend.reminder.dto;

import com.medivo.backend.reminder.ReminderMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public class UpdateReminderPreferenceRequest {

    private ReminderMode reminderMode;

    private String preferredLanguage;

    @Min(value = 1, message = "Max snooze count must be at least 1")
    @Max(value = 10, message = "Max snooze count must not exceed 10")
    private Integer maxSnoozeCount;

    @Min(value = 5, message = "Snooze interval must be at least 5 minutes")
    @Max(value = 60, message = "Snooze interval must not exceed 60 minutes")
    private Integer snoozeIntervalMinutes;

    @Min(value = 30, message = "Response window must be at least 30 minutes")
    @Max(value = 240, message = "Response window must not exceed 240 minutes")
    private Integer responseWindowMinutes;

    private Boolean voiceEnabled;

    private Boolean handsFreeModeEnabled;

    public ReminderMode getReminderMode() { return reminderMode; }
    public void setReminderMode(ReminderMode reminderMode) { this.reminderMode = reminderMode; }

    public String getPreferredLanguage() { return preferredLanguage; }
    public void setPreferredLanguage(String preferredLanguage) { this.preferredLanguage = preferredLanguage; }

    public Integer getMaxSnoozeCount() { return maxSnoozeCount; }
    public void setMaxSnoozeCount(Integer maxSnoozeCount) { this.maxSnoozeCount = maxSnoozeCount; }

    public Integer getSnoozeIntervalMinutes() { return snoozeIntervalMinutes; }
    public void setSnoozeIntervalMinutes(Integer snoozeIntervalMinutes) { this.snoozeIntervalMinutes = snoozeIntervalMinutes; }

    public Integer getResponseWindowMinutes() { return responseWindowMinutes; }
    public void setResponseWindowMinutes(Integer responseWindowMinutes) { this.responseWindowMinutes = responseWindowMinutes; }

    public Boolean getVoiceEnabled() { return voiceEnabled; }
    public void setVoiceEnabled(Boolean voiceEnabled) { this.voiceEnabled = voiceEnabled; }

    public Boolean getHandsFreeModeEnabled() { return handsFreeModeEnabled; }
    public void setHandsFreeModeEnabled(Boolean handsFreeModeEnabled) { this.handsFreeModeEnabled = handsFreeModeEnabled; }
}
