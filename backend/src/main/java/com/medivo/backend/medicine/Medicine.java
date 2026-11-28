package com.medivo.backend.medicine;

import com.medivo.backend.user.User;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "medicines",
        indexes = {
                @Index(name = "idx_medicine_patient_id", columnList = "patient_id"),
                @Index(name = "idx_medicine_active", columnList = "patient_id, is_active")
        }
)
public class Medicine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private User patient;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 100)
    private String dosage;

    @Column(length = 255)
    private String instructions;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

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

    public String getName() { return name; }

    public String getDosage() { return dosage; }

    public String getInstructions() { return instructions; }

    public Boolean getIsActive() { return isActive; }

    public User getCreatedBy() { return createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }

    // --- Setters ---

    public void setPatient(User patient) { this.patient = patient; }

    public void setName(String name) { this.name = name; }

    public void setDosage(String dosage) { this.dosage = dosage; }

    public void setInstructions(String instructions) { this.instructions = instructions; }

    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }
}
