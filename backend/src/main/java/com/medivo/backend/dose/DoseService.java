package com.medivo.backend.dose;

import com.medivo.backend.caregiver.LinkStatus;
import com.medivo.backend.caregiver.PatientCaregiverRepository;
import com.medivo.backend.dose.dto.DoseActionRequest;
import com.medivo.backend.dose.dto.DoseResponse;
import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.schedule.MedicineSchedule;
import com.medivo.backend.schedule.ScheduleRepository;
import com.medivo.backend.schedule.ScheduleType;
import com.medivo.backend.stock.StockService;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.util.*;

@Service
public class DoseService {

    private static final int MAX_SNOOZE_MINUTES = 60;
    private static final int DEFAULT_SNOOZE_MINUTES = 5;

    private final DoseRepository doseRepository;
    private final ScheduleRepository scheduleRepository;
    private final PatientCaregiverRepository linkRepository;
    private final StockService stockService;
    private final String defaultTimezone;

    public DoseService(DoseRepository doseRepository,
                       ScheduleRepository scheduleRepository,
                       PatientCaregiverRepository linkRepository,
                       StockService stockService,
                       @Value("${medivo.timezone:Asia/Kolkata}") String defaultTimezone) {
        this.doseRepository = doseRepository;
        this.scheduleRepository = scheduleRepository;
        this.linkRepository = linkRepository;
        this.stockService = stockService;
        this.defaultTimezone = defaultTimezone;
    }

    public ZoneId resolveZone(User user) {
        String tz = (user != null && user.getTimezone() != null && !user.getTimezone().isBlank())
                ? user.getTimezone()
                : defaultTimezone;
        try {
            return ZoneId.of(tz);
        } catch (Exception e) {
            return ZoneId.of("Asia/Kolkata");
        }
    }

    @Transactional
    public List<DoseResponse> generateDosesForDate(Long patientId, LocalDate date) {
        List<MedicineSchedule> schedules = scheduleRepository.findActiveSchedulesByPatientId(patientId);
        List<DoseRecord> generated = new ArrayList<>();

        String todayDay = date.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH).toUpperCase();

        for (MedicineSchedule schedule : schedules) {
            if (schedule.getScheduleType() == ScheduleType.SPECIFIC_DAYS) {
                if (schedule.getDaysOfWeek() == null || !schedule.getDaysOfWeek().toUpperCase().contains(todayDay)) {
                    continue;
                }
            }

            LocalDateTime scheduledTime = date.atTime(schedule.getTimeOfDay());

            Optional<DoseRecord> existing = doseRepository.findByScheduleIdAndScheduledTime(
                    schedule.getId(), scheduledTime);

            if (existing.isEmpty()) {
                DoseRecord dose = new DoseRecord();
                dose.setPatient(schedule.getMedicine().getPatient());
                dose.setMedicine(schedule.getMedicine());
                dose.setSchedule(schedule);
                dose.setScheduledTime(scheduledTime);
                dose.setStatus(DoseStatus.PENDING);
                dose.setSnoozeCount(0);
                dose.setAttemptCount(0);
                generated.add(doseRepository.save(dose));
            } else {
                generated.add(existing.get());
            }
        }

        return generated.stream().map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<DoseResponse> getDoseHistory(User caller, Long patientId,
                                              LocalDateTime start, LocalDateTime end) {
        verifyCallerCanViewPatient(caller, patientId);

        return doseRepository.findDoseHistoryForPatient(patientId, start, end)
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional
    public List<DoseResponse> getTodayDoses(User caller) {
        Long patientId;
        if (caller.getRole() == Role.PATIENT) {
            patientId = caller.getId();
        } else {
            throw new IllegalArgumentException("Only patients can view their today's doses directly. Caregivers should use patient-specific endpoints.");
        }

        LocalDate today = LocalDate.now(resolveZone(caller));
        LocalDateTime start = today.atStartOfDay();
        LocalDateTime end = today.atTime(23, 59, 59);

        // Generate doses for today if not already generated
        generateDosesForDate(patientId, today);

        return doseRepository.findDoseHistoryForPatient(patientId, start, end)
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<DoseResponse> getPendingDoses(User caller) {
        Long patientId;
        if (caller.getRole() == Role.PATIENT) {
            patientId = caller.getId();
        } else {
            throw new IllegalArgumentException("Only patients can view their pending doses directly");
        }

        return doseRepository.findByPatientIdAndStatusIn(patientId,
                        List.of(DoseStatus.PENDING, DoseStatus.SNOOZED))
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional
    public DoseResponse confirmDose(User caller, DoseActionRequest request) {
        DoseRecord dose = doseRepository.findById(request.getDoseId())
                .orElseThrow(() -> new IllegalArgumentException("Dose record not found"));

        // Patient's confirmation always wins
        if (caller.getRole() == Role.PATIENT) {
            if (!dose.getPatient().getId().equals(caller.getId())) {
                throw new IllegalArgumentException("This dose does not belong to you");
            }
        } else {
            verifyCallerCanViewPatient(caller, dose.getPatient().getId());
        }

        boolean alreadyConfirmed = dose.getStatus() == DoseStatus.TAKEN_CONFIRMED;
        if (alreadyConfirmed && caller.getRole() != Role.PATIENT) {
            throw new IllegalArgumentException("Patient has already confirmed this dose");
        }

        dose.setStatus(DoseStatus.TAKEN_CONFIRMED);
        dose.setActionTime(LocalDateTime.now(resolveZone(dose.getPatient())));
        dose.setActionBy(caller);
        if (request.getNotes() != null) {
            dose.setNotes(request.getNotes());
        }

        dose = doseRepository.save(dose);

        // Deduct stock only on transition to TAKEN_CONFIRMED
        if (!alreadyConfirmed) {
            stockService.deductStock(dose.getMedicine().getId(), 1);
        }

        return mapToResponse(dose);
    }

    @Transactional
    public DoseResponse snoozeDose(User caller, DoseActionRequest request) {
        DoseRecord dose = doseRepository.findById(request.getDoseId())
                .orElseThrow(() -> new IllegalArgumentException("Dose record not found"));

        if (!dose.getPatient().getId().equals(caller.getId())) {
            throw new IllegalArgumentException("Only the patient can snooze their own dose");
        }

        if (dose.getStatus() != DoseStatus.PENDING && dose.getStatus() != DoseStatus.SNOOZED) {
            throw new IllegalArgumentException("Cannot snooze a dose that is " + dose.getStatus());
        }

        int minutes = (request.getSnoozeDurationMinutes() != null)
                ? Math.min(request.getSnoozeDurationMinutes(), MAX_SNOOZE_MINUTES)
                : DEFAULT_SNOOZE_MINUTES;

        LocalDateTime now = LocalDateTime.now(resolveZone(dose.getPatient()));
        dose.setStatus(DoseStatus.SNOOZED);
        dose.setSnoozeUntil(now.plusMinutes(minutes));
        dose.setSnoozeCount(dose.getSnoozeCount() + 1);
        dose.setActionTime(now);
        dose.setActionBy(caller);

        return mapToResponse(doseRepository.save(dose));
    }

    @Transactional
    public DoseResponse declareNotTaken(User caller, DoseActionRequest request) {
        DoseRecord dose = doseRepository.findById(request.getDoseId())
                .orElseThrow(() -> new IllegalArgumentException("Dose record not found"));

        if (!dose.getPatient().getId().equals(caller.getId())) {
            throw new IllegalArgumentException("Only the patient can declare not taken");
        }

        dose.setStatus(DoseStatus.NOT_TAKEN_DECLARED);
        dose.setActionTime(LocalDateTime.now(resolveZone(dose.getPatient())));
        dose.setActionBy(caller);
        if (request.getNotes() != null) {
            dose.setNotes(request.getNotes());
        }

        return mapToResponse(doseRepository.save(dose));
    }

    @Transactional
    public DoseResponse skipByCaregiverAction(User caller, DoseActionRequest request) {
        DoseRecord dose = doseRepository.findById(request.getDoseId())
                .orElseThrow(() -> new IllegalArgumentException("Dose record not found"));

        if (caller.getRole() != Role.CAREGIVER) {
            throw new IllegalArgumentException("Only caregivers can skip doses");
        }

        verifyCallerCanViewPatient(caller, dose.getPatient().getId());

        // Patient's confirmation always wins
        if (dose.getStatus() == DoseStatus.TAKEN_CONFIRMED) {
            throw new IllegalArgumentException("Patient has already confirmed this dose. Patient confirmation takes priority.");
        }

        dose.setStatus(DoseStatus.SKIPPED_BY_CAREGIVER);
        dose.setActionTime(LocalDateTime.now(resolveZone(dose.getPatient())));
        dose.setActionBy(caller);
        if (request.getNotes() != null) {
            dose.setNotes(request.getNotes());
        }

        return mapToResponse(doseRepository.save(dose));
    }

    @Transactional
    public List<DoseResponse> getCaregiverDashboard(User caregiver) {
        if (caregiver.getRole() != Role.CAREGIVER) {
            throw new IllegalArgumentException("Only caregivers can access the dashboard");
        }

        List<Long> patientIds = linkRepository
                .findByCaregiverIdAndStatus(caregiver.getId(), LinkStatus.ACTIVE)
                .stream()
                .map(link -> link.getPatient().getId())
                .toList();

        LocalDate today = LocalDate.now(resolveZone(caregiver));
        LocalDateTime start = today.atStartOfDay();
        LocalDateTime end = today.atTime(23, 59, 59);

        // Generate doses for all linked patients
        for (Long pid : patientIds) {
            generateDosesForDate(pid, today);
        }

        return patientIds.stream()
                .flatMap(pid -> doseRepository.findDoseHistoryForPatient(pid, start, end).stream())
                .map(this::mapToResponse)
                .toList();
    }

    // --- helpers ---

    private void verifyCallerCanViewPatient(User caller, Long patientId) {
        if (caller.getId().equals(patientId)) {
            return;
        }
        if (caller.getRole() == Role.CAREGIVER) {
            boolean hasActiveLink = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .anyMatch(link -> link.getPatient().getId().equals(patientId));
            if (hasActiveLink) {
                return;
            }
        }
        throw new IllegalArgumentException("You do not have permission to view this patient's doses");
    }

    private DoseResponse mapToResponse(DoseRecord dose) {
        return new DoseResponse(
                dose.getId(),
                dose.getPatient().getId(),
                dose.getMedicine().getId(),
                dose.getMedicine().getName(),
                dose.getMedicine().getDosage(),
                dose.getSchedule().getId(),
                dose.getScheduledTime(),
                dose.getStatus(),
                dose.getActionTime(),
                dose.getActionBy() != null ? dose.getActionBy().getFullName() : null,
                dose.getSnoozeCount(),
                dose.getNotes(),
                dose.getCreatedAt()
        );
    }
}
