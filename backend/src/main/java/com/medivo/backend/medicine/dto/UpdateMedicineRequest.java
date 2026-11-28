package com.medivo.backend.medicine.dto;

import jakarta.validation.constraints.Size;

public class UpdateMedicineRequest {

    @Size(max = 150, message = "Medicine name must not exceed 150 characters")
    private String name;

    @Size(max = 100, message = "Dosage must not exceed 100 characters")
    private String dosage;

    @Size(max = 255, message = "Instructions must not exceed 255 characters")
    private String instructions;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDosage() { return dosage; }
    public void setDosage(String dosage) { this.dosage = dosage; }

    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }
}
