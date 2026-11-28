package com.medivo.backend.schedule;

import com.medivo.backend.caregiver.LinkStatus;
import com.medivo.backend.caregiver.PatientCaregiverRepository;
import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.medicine.MedicineRepository;
import com.medivo.backend.schedule.dto.BatchCreateScheduleRequest;
import com.medivo.backend.schedule.dto.CreateScheduleRequest;
import com.medivo.backend.schedule.dto.ScheduleResponse;
import com.medivo.backend.schedule.dto.UpdateScheduleRequest;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
public class ScheduleService {

    private static final List<String> ORDERED_DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN");
    private static final Set<String> VALID_DAYS = Set.copyOf(ORDERED_DAYS);
    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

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

        LocalTime time = parseTime(request.getTimeOfDay());
        String normalizedDays = resolveAndValidateDays(request.getScheduleType(), request.getDaysOfWeek());

        ensureNoDuplicateSchedule(medicine.getId(), time, request.getScheduleType(), normalizedDays, null);

        MedicineSchedule schedule = new MedicineSchedule();
        schedule.setMedicine(medicine);
        schedule.setScheduleType(request.getScheduleType());
        schedule.setTimeOfDay(time);
        schedule.setDaysOfWeek(normalizedDays);
        schedule.setIsActive(true);

        schedule = scheduleRepository.save(schedule);
        return mapToResponse(schedule);
    }

    @Transactional
    public List<ScheduleResponse> createSchedulesBatch(User caller, BatchCreateScheduleRequest request) {
        Medicine medicine = medicineRepository.findById(request.getMedicineId())
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        if (!medicine.getIsActive()) {
            throw new IllegalArgumentException("Cannot create a schedule for a deactivated medicine");
        }

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        if (request.getTimesOfDay() == null || request.getTimesOfDay().isEmpty()) {
            throw new IllegalArgumentException("At least one time of day is required");
        }

        String normalizedDays = resolveAndValidateDays(request.getScheduleType(), request.getDaysOfWeek());

        List<LocalTime> parsedTimes = new ArrayList<>();
        Set<LocalTime> seenInBatch = new HashSet<>();
        for (String rawTime : request.getTimesOfDay()) {
            LocalTime time = parseTime(rawTime);
            if (!seenInBatch.add(time)) {
                throw new IllegalArgumentException("Duplicate time in request: " + time.format(HH_MM));
            }
            ensureNoDuplicateSchedule(medicine.getId(), time, request.getScheduleType(), normalizedDays, null);
            parsedTimes.add(time);
        }

        parsedTimes.sort(Comparator.naturalOrder());

        List<MedicineSchedule> saved = new ArrayList<>();
        for (LocalTime time : parsedTimes) {
            MedicineSchedule schedule = new MedicineSchedule();
            schedule.setMedicine(medicine);
            schedule.setScheduleType(request.getScheduleType());
            schedule.setTimeOfDay(time);
            schedule.setDaysOfWeek(normalizedDays);
            schedule.setIsActive(true);
            saved.add(scheduleRepository.save(schedule));
        }

        return saved.stream().map(this::mapToResponse).toList();
    }

    @Transactional
    public ScheduleResponse updateSchedule(User caller, Long scheduleId, UpdateScheduleRequest request) {
        MedicineSchedule schedule = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new IllegalArgumentException("Schedule not found"));

        if (!schedule.getIsActive()) {
            throw new IllegalArgumentException("Cannot edit a deactivated schedule");
        }

        verifyCallerCanManagePatient(caller, schedule.getMedicine().getPatient());

        LocalTime time = parseTime(request.getTimeOfDay());
        String normalizedDays = resolveAndValidateDays(request.getScheduleType(), request.getDaysOfWeek());

        ensureNoDuplicateSchedule(schedule.getMedicine().getId(), time, request.getScheduleType(), normalizedDays, scheduleId);

        schedule.setScheduleType(request.getScheduleType());
        schedule.setTimeOfDay(time);
        schedule.setDaysOfWeek(normalizedDays);

        schedule = scheduleRepository.save(schedule);
        return mapToResponse(schedule);
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> getSchedulesByMedicine(User caller, Long medicineId) {
        Medicine medicine = medicineRepository.findById(medicineId)
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        return scheduleRepository.findActiveByMedicineId(medicineId)
                .stream()
                .sorted(Comparator.comparing(MedicineSchedule::getTimeOfDay))
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> getMySchedules(User caller) {
        if (caller.getRole() == Role.PATIENT) {
            return scheduleRepository.findActiveSchedulesByPatientId(caller.getId())
                    .stream()
                    .sorted(Comparator.comparing(MedicineSchedule::getTimeOfDay))
                    .map(this::mapToResponse)
                    .toList();
        } else {
            List<Long> patientIds = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .map(link -> link.getPatient().getId())
                    .toList();

            return patientIds.stream()
                    .flatMap(pid -> scheduleRepository.findActiveSchedulesByPatientId(pid).stream())
                    .sorted(Comparator.comparing(MedicineSchedule::getTimeOfDay))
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

    private LocalTime parseTime(String rawTime) {
        if (rawTime == null || rawTime.isBlank()) {
            throw new IllegalArgumentException("Time of day is required (HH:mm)");
        }
        try {
            LocalTime parsed = LocalTime.parse(rawTime.trim());
            return LocalTime.of(parsed.getHour(), parsed.getMinute());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid time format: " + rawTime + ". Use 24-hour HH:mm (e.g., 08:00, 14:30, 20:00)");
        }
    }

    private String resolveAndValidateDays(ScheduleType scheduleType, String daysOfWeek) {
        if (scheduleType == ScheduleType.DAILY) {
            return null;
        }
        if (daysOfWeek == null || daysOfWeek.isBlank()) {
            throw new IllegalArgumentException("Days of week required for SPECIFIC_DAYS schedule");
        }
        Set<String> selected = new HashSet<>();
        for (String token : daysOfWeek.split(",")) {
            String day = token.trim().toUpperCase(Locale.ENGLISH);
            if (day.isEmpty()) continue;
            if (!VALID_DAYS.contains(day)) {
                throw new IllegalArgumentException("Invalid day: " + token.trim() + ". Valid values: MON,TUE,WED,THU,FRI,SAT,SUN");
            }
            selected.add(day);
        }
        if (selected.isEmpty()) {
            throw new IllegalArgumentException("At least one valid day of week is required");
        }
        return String.join(",", ORDERED_DAYS.stream().filter(selected::contains).toList());
    }

    private void ensureNoDuplicateSchedule(Long medicineId,
                                           LocalTime time,
                                           ScheduleType newType,
                                           String newNormalizedDays,
                                           Long excludeScheduleId) {
        List<MedicineSchedule> existing = scheduleRepository.findActiveByMedicineId(medicineId);
        Set<String> newDaysSet = newType == ScheduleType.DAILY
                ? VALID_DAYS
                : Set.of(newNormalizedDays.split(","));

        for (MedicineSchedule s : existing) {
            if (excludeScheduleId != null && s.getId().equals(excludeScheduleId)) {
                continue;
            }
            if (!s.getTimeOfDay().withSecond(0).withNano(0).equals(time)) {
                continue;
            }
            Set<String> existingDaysSet = (s.getScheduleType() == ScheduleType.DAILY || s.getDaysOfWeek() == null)
                    ? VALID_DAYS
                    : Set.of(s.getDaysOfWeek().toUpperCase(Locale.ENGLISH).split(","));

            boolean overlaps = existingDaysSet.stream().anyMatch(newDaysSet::contains);
            if (overlaps) {
                throw new IllegalArgumentException(
                        "A schedule at " + time.format(HH_MM) + " already exists for this medicine on overlapping days");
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
