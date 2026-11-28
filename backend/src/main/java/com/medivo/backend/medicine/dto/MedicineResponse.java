package com.medivo.backend.medicine.dto;

import java.time.LocalDateTime;

public class MedicineResponse {

    private Long id;
    private Long patientId;
    private String patientName;
    private String name;
    private String dosage;
    private String instructions;
    private Boolean isActive;
    private LocalDateTime createdAt;

    public MedicineResponse() {}

    public MedicineResponse(Long id, Long patientId, String patientName,
                            String name, String dosage, String instructions,
                            Boolean isActive, LocalDateTime createdAt) {
        this.id = id;
        this.patientId = patientId;
        this.patientName = patientName;
        this.name = name;
        this.dosage = dosage;
        this.instructions = instructions;
        this.isActive = isActive;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getPatientId() { return patientId; }
    public String getPatientName() { return patientName; }
    public String getName() { return name; }
    public String getDosage() { return dosage; }
    public String getInstructions() { return instructions; }
    public Boolean getIsActive() { return isActive; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
