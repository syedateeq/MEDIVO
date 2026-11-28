package com.medivo.backend.dose.dto;

import jakarta.validation.constraints.NotNull;

public class DoseActionRequest {

    @NotNull(message = "Dose ID is required")
    private Long doseId;

    private String action; // CONFIRM, SNOOZE, SKIP, DECLARE_NOT_TAKEN

    private Integer snoozeDurationMinutes;

    private String notes;

    public Long getDoseId() { return doseId; }
    public void setDoseId(Long doseId) { this.doseId = doseId; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public Integer getSnoozeDurationMinutes() { return snoozeDurationMinutes; }
    public void setSnoozeDurationMinutes(Integer snoozeDurationMinutes) { this.snoozeDurationMinutes = snoozeDurationMinutes; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
