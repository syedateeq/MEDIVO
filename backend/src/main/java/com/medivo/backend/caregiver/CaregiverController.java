package com.medivo.backend.caregiver;

import com.medivo.backend.caregiver.dto.InviteLinkRequest;
import com.medivo.backend.caregiver.dto.LinkResponse;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/caregivers")
public class CaregiverController {

    private final CaregiverService caregiverService;
    private final UserRepository userRepository;

    public CaregiverController(CaregiverService caregiverService, UserRepository userRepository) {
        this.caregiverService = caregiverService;
        this.userRepository = userRepository;
    }

    private User getUser(Authentication authentication) {
        return userRepository.findByPhoneNumber(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + authentication.getName()));
    }

    @PostMapping("/invite")
    public ResponseEntity<LinkResponse> invite(
            Authentication auth,
            @Valid @RequestBody InviteLinkRequest request) {
        LinkResponse response = caregiverService.invitePatient(getUser(auth).getId(), request.getPatientPhoneNumber());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/pending")
    public ResponseEntity<List<LinkResponse>> getPendingInvites(Authentication auth) {
        return ResponseEntity.ok(caregiverService.getPendingInvitesForPatient(getUser(auth).getId()));
    }

    @PostMapping("/{linkId}/accept")
    public ResponseEntity<LinkResponse> accept(Authentication auth, @PathVariable Long linkId) {
        return ResponseEntity.ok(caregiverService.acceptInvite(getUser(auth).getId(), linkId));
    }

    @PostMapping("/{linkId}/reject")
    public ResponseEntity<LinkResponse> reject(Authentication auth, @PathVariable Long linkId) {
        return ResponseEntity.ok(caregiverService.rejectInvite(getUser(auth).getId(), linkId));
    }

    @DeleteMapping("/{linkId}")
    public ResponseEntity<Void> revoke(Authentication auth, @PathVariable Long linkId) {
        caregiverService.revokeLink(getUser(auth).getId(), linkId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/links")
    public ResponseEntity<List<LinkResponse>> getActiveLinks(Authentication auth) {
        return ResponseEntity.ok(caregiverService.getActiveLinksForUser(getUser(auth).getId()));
    }
}