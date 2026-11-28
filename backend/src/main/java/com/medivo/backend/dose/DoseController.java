package com.medivo.backend.dose;

import com.medivo.backend.dose.dto.DoseActionRequest;
import com.medivo.backend.dose.dto.DoseResponse;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/doses")
public class DoseController {

    private final DoseService doseService;
    private final UserRepository userRepository;

    public DoseController(DoseService doseService, UserRepository userRepository) {
        this.doseService = doseService;
        this.userRepository = userRepository;
    }

    private User getUser(Authentication authentication) {
        return userRepository.findByPhoneNumber(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + authentication.getName()));
    }

    @GetMapping("/today")
    public ResponseEntity<List<DoseResponse>> getTodayDoses(Authentication auth) {
        return ResponseEntity.ok(doseService.getTodayDoses(getUser(auth)));
    }

    @GetMapping("/pending")
    public ResponseEntity<List<DoseResponse>> getPendingDoses(Authentication auth) {
        return ResponseEntity.ok(doseService.getPendingDoses(getUser(auth)));
    }

    @GetMapping("/history")
    public ResponseEntity<List<DoseResponse>> getDoseHistory(
            Authentication auth,
            @RequestParam Long patientId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime end) {
        return ResponseEntity.ok(doseService.getDoseHistory(getUser(auth), patientId, start, end));
    }

    @GetMapping("/dashboard")
    public ResponseEntity<List<DoseResponse>> getCaregiverDashboard(Authentication auth) {
        return ResponseEntity.ok(doseService.getCaregiverDashboard(getUser(auth)));
    }

    @PostMapping("/confirm")
    public ResponseEntity<DoseResponse> confirmDose(
            Authentication auth,
            @Valid @RequestBody DoseActionRequest request) {
        return ResponseEntity.ok(doseService.confirmDose(getUser(auth), request));
    }

    @PostMapping("/snooze")
    public ResponseEntity<DoseResponse> snoozeDose(
            Authentication auth,
            @Valid @RequestBody DoseActionRequest request) {
        return ResponseEntity.ok(doseService.snoozeDose(getUser(auth), request));
    }

    @PostMapping("/not-taken")
    public ResponseEntity<DoseResponse> declareNotTaken(
            Authentication auth,
            @Valid @RequestBody DoseActionRequest request) {
        return ResponseEntity.ok(doseService.declareNotTaken(getUser(auth), request));
    }

    @PostMapping("/skip")
    public ResponseEntity<DoseResponse> skipByCaregiverAction(
            Authentication auth,
            @Valid @RequestBody DoseActionRequest request) {
        return ResponseEntity.ok(doseService.skipByCaregiverAction(getUser(auth), request));
    }
}
