package com.medivo.backend.caregiver;

import com.medivo.backend.caregiver.dto.LinkResponse;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class CaregiverService {

    private final PatientCaregiverRepository linkRepository;
    private final UserRepository userRepository;

    public CaregiverService(PatientCaregiverRepository linkRepository,
                            UserRepository userRepository) {
        this.linkRepository = linkRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public LinkResponse invitePatient(Long caregiverId, String patientPhone) {
        User caregiver = getUser(caregiverId);
        User patient = userRepository.findByPhoneNumber(patientPhone)
                .orElseThrow(() -> new IllegalArgumentException("Patient with this phone number not found"));

        // Security checks
        if (caregiver.getRole() != Role.CAREGIVER) {
            throw new IllegalArgumentException("Only caregivers can send invites");
        }
        if (patient.getRole() != Role.PATIENT) {
            throw new IllegalArgumentException("The target user is not a patient");
        }
        if (caregiver.getId().equals(patient.getId())) {
            throw new IllegalArgumentException("You cannot link to yourself");
        }
        if (linkRepository.existsByPatientIdAndCaregiverId(patient.getId(), caregiver.getId())) {
            throw new IllegalArgumentException("An invite or link already exists for this patient");
        }

        PatientCaregiverLink link = new PatientCaregiverLink();
        link.setPatient(patient);
        link.setCaregiver(caregiver);
        link.setStatus(LinkStatus.PENDING);
        link = linkRepository.save(link);

        return mapToResponse(link);
    }

    @Transactional(readOnly = true)
    public List<LinkResponse> getPendingInvitesForPatient(Long patientId) {
        return linkRepository.findByPatientIdAndStatus(patientId, LinkStatus.PENDING)
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional
    public LinkResponse acceptInvite(Long patientId, Long linkId) {
        PatientCaregiverLink link = getValidLinkForPatient(patientId, linkId);
        if (link.getStatus() != LinkStatus.PENDING) {
            throw new IllegalArgumentException("This invite is not pending");
        }
        link.setStatus(LinkStatus.ACTIVE);
        link.setLinkedAt(LocalDateTime.now());
        return mapToResponse(linkRepository.save(link));
    }

    @Transactional
    public LinkResponse rejectInvite(Long patientId, Long linkId) {
        PatientCaregiverLink link = getValidLinkForPatient(patientId, linkId);
        if (link.getStatus() != LinkStatus.PENDING) {
            throw new IllegalArgumentException("This invite is not pending");
        }
        link.setStatus(LinkStatus.REJECTED);
        return mapToResponse(linkRepository.save(link));
    }

    @Transactional
    public void revokeLink(Long userId, Long linkId) {
        PatientCaregiverLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new IllegalArgumentException("Link not found"));

        // Only the patient or caregiver in this link can revoke it
        if (!link.getPatient().getId().equals(userId) && !link.getCaregiver().getId().equals(userId)) {
            throw new IllegalArgumentException("You are not part of this link");
        }
        if (link.getStatus() != LinkStatus.ACTIVE) {
            throw new IllegalArgumentException("Only active links can be revoked");
        }

        link.setStatus(LinkStatus.REVOKED);
        link.setRevokedAt(LocalDateTime.now());
        linkRepository.save(link);
    }

    @Transactional(readOnly = true)
    public List<LinkResponse> getActiveLinksForUser(Long userId) {
        return linkRepository.findAllForUserByStatus(userId, LinkStatus.ACTIVE)
                .stream().map(this::mapToResponse).toList();
    }

    // --- Helpers ---

    private User getUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
    }

    private PatientCaregiverLink getValidLinkForPatient(Long patientId, Long linkId) {
        PatientCaregiverLink link = linkRepository.findById(linkId)
                .orElseThrow(() -> new IllegalArgumentException("Link not found"));
        if (!link.getPatient().getId().equals(patientId)) {
            throw new IllegalArgumentException("You are not the patient for this invite");
        }
        return link;
    }

    private LinkResponse mapToResponse(PatientCaregiverLink link) {
        return new LinkResponse(
                link.getId(),
                link.getPatient().getId(),
                link.getPatient().getFullName(),
                link.getPatient().getPhoneNumber(),
                link.getCaregiver().getId(),
                link.getCaregiver().getFullName(),
                link.getCaregiver().getPhoneNumber(),
                link.getStatus(),
                link.getCreatedAt()
        );
    }
}