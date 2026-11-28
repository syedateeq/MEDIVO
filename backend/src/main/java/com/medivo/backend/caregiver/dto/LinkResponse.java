package com.medivo.backend.caregiver.dto;

import com.medivo.backend.caregiver.LinkStatus;
import java.time.LocalDateTime;

public class LinkResponse {

    private Long linkId;
    private Long patientId;
    private String patientName;
    private String patientPhone;
    private Long caregiverId;
    private String caregiverName;
    private String caregiverPhone;
    private LinkStatus status;
    private LocalDateTime createdAt;

    public LinkResponse() {}

    public LinkResponse(Long linkId, Long patientId, String patientName, String patientPhone,
                        Long caregiverId, String caregiverName, String caregiverPhone,
                        LinkStatus status, LocalDateTime createdAt) {
        this.linkId = linkId;
        this.patientId = patientId;
        this.patientName = patientName;
        this.patientPhone = patientPhone;
        this.caregiverId = caregiverId;
        this.caregiverName = caregiverName;
        this.caregiverPhone = caregiverPhone;
        this.status = status;
        this.createdAt = createdAt;
    }

    public Long getLinkId() { return linkId; }
    public Long getPatientId() { return patientId; }
    public String getPatientName() { return patientName; }
    public String getPatientPhone() { return patientPhone; }
    public Long getCaregiverId() { return caregiverId; }
    public String getCaregiverName() { return caregiverName; }
    public String getCaregiverPhone() { return caregiverPhone; }
    public LinkStatus getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}