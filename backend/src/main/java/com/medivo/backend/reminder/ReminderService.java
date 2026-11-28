package com.medivo.backend.reminder;

import com.medivo.backend.reminder.dto.ReminderPreferenceResponse;
import com.medivo.backend.reminder.dto.UpdateReminderPreferenceRequest;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
public class ReminderService {

    private static final Set<String> SUPPORTED_LANGUAGES = Set.of("en", "hi", "te");

    private final ReminderPreferenceRepository preferenceRepository;

    public ReminderService(ReminderPreferenceRepository preferenceRepository) {
        this.preferenceRepository = preferenceRepository;
    }

    @Transactional
    public ReminderPreferenceResponse getPreferences(User caller) {
        if (caller.getRole() != Role.PATIENT) {
            throw new IllegalArgumentException("Only patients can manage reminder preferences");
        }

        ReminderPreference pref = preferenceRepository.findByPatientId(caller.getId())
                .orElseGet(() -> createDefaultPreference(caller));

        return mapToResponse(pref);
    }

    @Transactional
    public ReminderPreferenceResponse updatePreferences(User caller, UpdateReminderPreferenceRequest request) {
        if (caller.getRole() != Role.PATIENT) {
            throw new IllegalArgumentException("Only patients can manage reminder preferences");
        }

        ReminderPreference pref = preferenceRepository.findByPatientId(caller.getId())
                .orElseGet(() -> createDefaultPreference(caller));

        if (request.getReminderMode() != null) {
            pref.setReminderMode(request.getReminderMode());
        }
        if (request.getPreferredLanguage() != null) {
            if (!SUPPORTED_LANGUAGES.contains(request.getPreferredLanguage())) {
                throw new IllegalArgumentException(
                        "Unsupported language: " + request.getPreferredLanguage() +
                        ". Supported: en, hi, te");
            }
            pref.setPreferredLanguage(request.getPreferredLanguage());
        }
        if (request.getMaxSnoozeCount() != null) {
            pref.setMaxSnoozeCount(request.getMaxSnoozeCount());
        }
        if (request.getSnoozeIntervalMinutes() != null) {
            pref.setSnoozeIntervalMinutes(request.getSnoozeIntervalMinutes());
        }
        if (request.getResponseWindowMinutes() != null) {
            pref.setResponseWindowMinutes(request.getResponseWindowMinutes());
        }
        if (request.getVoiceEnabled() != null) {
            pref.setVoiceEnabled(request.getVoiceEnabled());
        }
        if (request.getHandsFreeModeEnabled() != null) {
            pref.setHandsFreeModeEnabled(request.getHandsFreeModeEnabled());
        }

        pref = preferenceRepository.save(pref);
        return mapToResponse(pref);
    }

    private ReminderPreference createDefaultPreference(User patient) {
        ReminderPreference pref = new ReminderPreference();
        pref.setPatient(patient);
        pref.setReminderMode(ReminderMode.NOTIFICATION);
        pref.setPreferredLanguage(patient.getPreferredLanguage() != null ? patient.getPreferredLanguage() : "en");
        pref.setMaxSnoozeCount(3);
        pref.setSnoozeIntervalMinutes(10);
        pref.setResponseWindowMinutes(120);
        pref.setVoiceEnabled(false);
        pref.setHandsFreeModeEnabled(false);
        return preferenceRepository.save(pref);
    }

    private ReminderPreferenceResponse mapToResponse(ReminderPreference pref) {
        return new ReminderPreferenceResponse(
                pref.getId(),
                pref.getPatient().getId(),
                pref.getReminderMode(),
                pref.getPreferredLanguage(),
                pref.getMaxSnoozeCount(),
                pref.getSnoozeIntervalMinutes(),
                pref.getResponseWindowMinutes(),
                pref.getVoiceEnabled(),
                Boolean.TRUE.equals(pref.getHandsFreeModeEnabled()),
                pref.getUpdatedAt()
        );
    }
}
