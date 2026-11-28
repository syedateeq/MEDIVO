package com.medivo.backend.schedule.dto;

import com.medivo.backend.schedule.ScheduleType;
import java.time.LocalTime;
import java.time.LocalDateTime;

public class ScheduleResponse {

    private Long id;
    private Long medicineId;
    private String medicineName;
    private ScheduleType scheduleType;
    private LocalTime timeOfDay;
    private String daysOfWeek;
    private Boolean isActive;
    private LocalDateTime createdAt;

    public ScheduleResponse() {}

    public ScheduleResponse(Long id, Long medicineId, String medicineName,
                            ScheduleType scheduleType, LocalTime timeOfDay,
                            String daysOfWeek, Boolean isActive, LocalDateTime createdAt) {
        this.id = id;
        this.medicineId = medicineId;
        this.medicineName = medicineName;
        this.scheduleType = scheduleType;
        this.timeOfDay = timeOfDay;
        this.daysOfWeek = daysOfWeek;
        this.isActive = isActive;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getMedicineId() { return medicineId; }
    public String getMedicineName() { return medicineName; }
    public ScheduleType getScheduleType() { return scheduleType; }
    public LocalTime getTimeOfDay() { return timeOfDay; }
    public String getDaysOfWeek() { return daysOfWeek; }
    public Boolean getIsActive() { return isActive; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
