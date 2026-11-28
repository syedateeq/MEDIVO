package com.medivo.backend.schedule;

import com.medivo.backend.caregiver.LinkStatus;
import com.medivo.backend.caregiver.PatientCaregiverRepository;
import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.medicine.MedicineRepository;
import com.medivo.backend.schedule.dto.CreateScheduleRequest;
import com.medivo.backend.schedule.dto.ScheduleResponse;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

@Service
public class ScheduleService {

    private static final Set<String> VALID_DAYS = Set.of("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN");

    private final ScheduleRepository scheduleRepository;
    private final MedicineRepository medicineRepository;
    private final PatientCaregiverRepository linkRepository;

    public ScheduleService(ScheduleRepository scheduleRepository,
                           MedicineRepository medicineRepository,
                           PatientCaregiverRepository linkRepository) {
        this.scheduleRepository = scheduleRepository;
        this.medicineRepository = medicineRepository;
        this.linkRepository = linkRepository;
    }

    @Transactional
    public ScheduleResponse createSchedule(User caller, CreateScheduleRequest request) {
        Medicine medicine = medicineRepository.findById(request.getMedicineId())
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        if (!medicine.getIsActive()) {
            throw new IllegalArgumentException("Cannot create a schedule for a deactivated medicine");
        }

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        LocalTime time;
        try {
            time = LocalTime.parse(request.getTimeOfDay());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid time format. Use HH:mm (e.g., 08:00, 14:30)");
        }

        if (request.getScheduleType() == ScheduleType.SPECIFIC_DAYS) {
            if (request.getDaysOfWeek() == null || request.getDaysOfWeek().isBlank()) {
                throw new IllegalArgumentException("Days of week required for SPECIFIC_DAYS schedule");
            }
            validateDaysOfWeek(request.getDaysOfWeek());
        }

        MedicineSchedule schedule = new MedicineSchedule();
        schedule.setMedicine(medicine);
        schedule.setScheduleType(request.getScheduleType());
        schedule.setTimeOfDay(time);
        schedule.setDaysOfWeek(request.getScheduleType() == ScheduleType.DAILY ? null : request.getDaysOfWeek());
        schedule.setIsActive(true);

        schedule = scheduleRepository.save(schedule);
        return mapToResponse(schedule);
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> getSchedulesByMedicine(User caller, Long medicineId) {
        Medicine medicine = medicineRepository.findById(medicineId)
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        return scheduleRepository.findActiveByMedicineId(medicineId)
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> getMySchedules(User caller) {
        if (caller.getRole() == Role.PATIENT) {
            return scheduleRepository.findActiveSchedulesByPatientId(caller.getId())
                    .stream().map(this::mapToResponse).toList();
        } else {
            List<Long> patientIds = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .map(link -> link.getPatient().getId())
                    .toList();

            return patientIds.stream()
                    .flatMap(pid -> scheduleRepository.findActiveSchedulesByPatientId(pid).stream())
                    .map(this::mapToResponse)
                    .toList();
        }
    }

    @Transactional
    public void deactivateSchedule(User caller, Long scheduleId) {
        MedicineSchedule schedule = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new IllegalArgumentException("Schedule not found"));

        verifyCallerCanManagePatient(caller, schedule.getMedicine().getPatient());

        schedule.setIsActive(false);
        scheduleRepository.save(schedule);
    }

    private void validateDaysOfWeek(String daysOfWeek) {
        String[] days = daysOfWeek.split(",");
        for (String day : days) {
            if (!VALID_DAYS.contains(day.trim().toUpperCase())) {
                throw new IllegalArgumentException("Invalid day: " + day.trim() + ". Valid values: MON,TUE,WED,THU,FRI,SAT,SUN");
            }
        }
    }

    private void verifyCallerCanManagePatient(User caller, User patient) {
        if (caller.getId().equals(patient.getId())) {
            return;
        }
        if (caller.getRole() == Role.CAREGIVER) {
            boolean hasActiveLink = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .anyMatch(link -> link.getPatient().getId().equals(patient.getId()));
            if (hasActiveLink) {
                return;
            }
        }
        throw new IllegalArgumentException("You do not have permission to manage schedules for this patient");
    }

    private ScheduleResponse mapToResponse(MedicineSchedule schedule) {
        return new ScheduleResponse(
                schedule.getId(),
                schedule.getMedicine().getId(),
                schedule.getMedicine().getName(),
                schedule.getScheduleType(),
                schedule.getTimeOfDay(),
                schedule.getDaysOfWeek(),
                schedule.getIsActive(),
                schedule.getCreatedAt()
        );
    }
}
