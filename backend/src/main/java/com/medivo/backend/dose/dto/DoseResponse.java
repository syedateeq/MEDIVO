package com.medivo.backend.dose.dto;

import com.medivo.backend.dose.DoseStatus;
import java.time.LocalDateTime;

public class DoseResponse {

    private Long id;
    private Long patientId;
    private Long medicineId;
    private String medicineName;
    private String dosage;
    private Long scheduleId;
    private LocalDateTime scheduledTime;
    private DoseStatus status;
    private LocalDateTime actionTime;
    private String actionByName;
    private Integer snoozeCount;
    private String notes;
    private LocalDateTime createdAt;

    public DoseResponse() {}

    public DoseResponse(Long id, Long patientId, Long medicineId, String medicineName,
                        String dosage, Long scheduleId, LocalDateTime scheduledTime,
                        DoseStatus status, LocalDateTime actionTime, String actionByName,
                        Integer snoozeCount, String notes, LocalDateTime createdAt) {
        this.id = id;
        this.patientId = patientId;
        this.medicineId = medicineId;
        this.medicineName = medicineName;
        this.dosage = dosage;
        this.scheduleId = scheduleId;
        this.scheduledTime = scheduledTime;
        this.status = status;
        this.actionTime = actionTime;
        this.actionByName = actionByName;
        this.snoozeCount = snoozeCount;
        this.notes = notes;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getPatientId() { return patientId; }
    public Long getMedicineId() { return medicineId; }
    public String getMedicineName() { return medicineName; }
    public String getDosage() { return dosage; }
    public Long getScheduleId() { return scheduleId; }
    public LocalDateTime getScheduledTime() { return scheduledTime; }
    public DoseStatus getStatus() { return status; }
    public LocalDateTime getActionTime() { return actionTime; }
    public String getActionByName() { return actionByName; }
    public Integer getSnoozeCount() { return snoozeCount; }
    public String getNotes() { return notes; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
