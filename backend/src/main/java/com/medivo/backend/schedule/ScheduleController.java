package com.medivo.backend.schedule;

import com.medivo.backend.schedule.dto.BatchCreateScheduleRequest;
import com.medivo.backend.schedule.dto.CreateScheduleRequest;
import com.medivo.backend.schedule.dto.ScheduleResponse;
import com.medivo.backend.schedule.dto.UpdateScheduleRequest;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/schedules")
public class ScheduleController {

    private final ScheduleService scheduleService;
    private final UserRepository userRepository;

    public ScheduleController(ScheduleService scheduleService, UserRepository userRepository) {
        this.scheduleService = scheduleService;
        this.userRepository = userRepository;
    }

    private User getUser(Authentication authentication) {
        return userRepository.findByPhoneNumber(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<ScheduleResponse> create(
            Authentication auth,
            @Valid @RequestBody CreateScheduleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(scheduleService.createSchedule(getUser(auth), request));
    }

    @PostMapping("/batch")
    public ResponseEntity<List<ScheduleResponse>> createBatch(
            Authentication auth,
            @Valid @RequestBody BatchCreateScheduleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(scheduleService.createSchedulesBatch(getUser(auth), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ScheduleResponse> update(
            Authentication auth,
            @PathVariable Long id,
            @Valid @RequestBody UpdateScheduleRequest request) {
        return ResponseEntity.ok(scheduleService.updateSchedule(getUser(auth), id, request));
    }

    @GetMapping
    public ResponseEntity<List<ScheduleResponse>> listMySchedules(Authentication auth) {
        return ResponseEntity.ok(scheduleService.getMySchedules(getUser(auth)));
    }

    @GetMapping("/medicine/{medicineId}")
    public ResponseEntity<List<ScheduleResponse>> listByMedicine(
            Authentication auth,
            @PathVariable Long medicineId) {
        return ResponseEntity.ok(scheduleService.getSchedulesByMedicine(getUser(auth), medicineId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivate(Authentication auth, @PathVariable Long id) {
        scheduleService.deactivateSchedule(getUser(auth), id);
        return ResponseEntity.noContent().build();
    }
}
