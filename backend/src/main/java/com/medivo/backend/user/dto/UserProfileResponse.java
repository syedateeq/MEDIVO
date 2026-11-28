package com.medivo.backend.user.dto;

import java.time.LocalDateTime;

public class UserProfileResponse {

    private Long id;
    private String phoneNumber;
    private String fullName;
    private String role;
    private String preferredLanguage;
    private Boolean isActive;
    private LocalDateTime createdAt;

    public UserProfileResponse() {}

    public UserProfileResponse(Long id, String phoneNumber, String fullName,
                                String role, String preferredLanguage,
                                Boolean isActive, LocalDateTime createdAt) {
        this.id = id;
        this.phoneNumber = phoneNumber;
        this.fullName = fullName;
        this.role = role;
        this.preferredLanguage = preferredLanguage;
        this.isActive = isActive;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public String getPhoneNumber() { return phoneNumber; }
    public String getFullName() { return fullName; }
    public String getRole() { return role; }
    public String getPreferredLanguage() { return preferredLanguage; }
    public Boolean getIsActive() { return isActive; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
