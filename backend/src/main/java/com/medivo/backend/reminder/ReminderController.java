package com.medivo.backend.reminder;

import com.medivo.backend.reminder.dto.ReminderPreferenceResponse;
import com.medivo.backend.reminder.dto.UpdateReminderPreferenceRequest;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reminders")
public class ReminderController {

    private final ReminderService reminderService;
    private final UserRepository userRepository;

    public ReminderController(ReminderService reminderService, UserRepository userRepository) {
        this.reminderService = reminderService;
        this.userRepository = userRepository;
    }

    private User getUser(Authentication authentication) {
        return userRepository.findByPhoneNumber(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + authentication.getName()));
    }

    @GetMapping("/preferences")
    public ResponseEntity<ReminderPreferenceResponse> getPreferences(Authentication auth) {
        return ResponseEntity.ok(reminderService.getPreferences(getUser(auth)));
    }

    @PutMapping("/preferences")
    public ResponseEntity<ReminderPreferenceResponse> updatePreferences(
            Authentication auth,
            @Valid @RequestBody UpdateReminderPreferenceRequest request) {
        return ResponseEntity.ok(reminderService.updatePreferences(getUser(auth), request));
    }
}
