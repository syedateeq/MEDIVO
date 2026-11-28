package com.medivo.backend.dose;

import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.schedule.MedicineSchedule;
import com.medivo.backend.user.User;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "dose_records",
        indexes = {
                @Index(name = "idx_dose_patient_id", columnList = "patient_id"),
                @Index(name = "idx_dose_schedule_id", columnList = "schedule_id"),
                @Index(name = "idx_dose_status", columnList = "status"),
                @Index(name = "idx_dose_scheduled_time", columnList = "scheduled_time")
        }
)
public class DoseRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private User patient;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "medicine_id", nullable = false)
    private Medicine medicine;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "schedule_id", nullable = false)
    private MedicineSchedule schedule;

    @Column(name = "scheduled_time", nullable = false)
    private LocalDateTime scheduledTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private DoseStatus status = DoseStatus.PENDING;

    @Column(name = "action_time")
    private LocalDateTime actionTime;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "action_by")
    private User actionBy;

    @Column(name = "snooze_until")
    private LocalDateTime snoozeUntil;

    @Column(name = "snooze_count")
    private Integer snoozeCount = 0;

    @Column(name = "attempt_count")
    private Integer attemptCount = 0;

    @Column(name = "last_reminded_at")
    private LocalDateTime lastRemindedAt;

    @Column(length = 255)
    private String notes;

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
    public Medicine getMedicine() { return medicine; }
    public MedicineSchedule getSchedule() { return schedule; }
    public LocalDateTime getScheduledTime() { return scheduledTime; }
    public DoseStatus getStatus() { return status; }
    public LocalDateTime getActionTime() { return actionTime; }
    public User getActionBy() { return actionBy; }
    public LocalDateTime getSnoozeUntil() { return snoozeUntil; }
    public Integer getSnoozeCount() { return snoozeCount; }
    public Integer getAttemptCount() { return attemptCount; }
    public LocalDateTime getLastRemindedAt() { return lastRemindedAt; }
    public String getNotes() { return notes; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    // --- Setters ---
    public void setPatient(User patient) { this.patient = patient; }
    public void setMedicine(Medicine medicine) { this.medicine = medicine; }
    public void setSchedule(MedicineSchedule schedule) { this.schedule = schedule; }
    public void setScheduledTime(LocalDateTime scheduledTime) { this.scheduledTime = scheduledTime; }
    public void setStatus(DoseStatus status) { this.status = status; }
    public void setActionTime(LocalDateTime actionTime) { this.actionTime = actionTime; }
    public void setActionBy(User actionBy) { this.actionBy = actionBy; }
    public void setSnoozeUntil(LocalDateTime snoozeUntil) { this.snoozeUntil = snoozeUntil; }
    public void setSnoozeCount(Integer snoozeCount) { this.snoozeCount = snoozeCount; }
    public void setAttemptCount(Integer attemptCount) { this.attemptCount = attemptCount; }
    public void setLastRemindedAt(LocalDateTime lastRemindedAt) { this.lastRemindedAt = lastRemindedAt; }
    public void setNotes(String notes) { this.notes = notes; }
}
