package com.medivo.backend.notification;

import com.medivo.backend.dose.DoseRecord;
import com.medivo.backend.dose.DoseRepository;
import com.medivo.backend.dose.DoseStatus;
import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.medicine.MedicineRepository;
import com.medivo.backend.schedule.MedicineSchedule;
import com.medivo.backend.schedule.ScheduleRepository;
import com.medivo.backend.schedule.ScheduleType;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
@TestPropertySource(properties = "medivo.scheduler.enabled=false")
class ReminderSchedulerServiceTest {

    @Autowired private ReminderSchedulerService reminderSchedulerService;
    @Autowired private UserRepository userRepository;
    @Autowired private MedicineRepository medicineRepository;
    @Autowired private ScheduleRepository scheduleRepository;
    @Autowired private DoseRepository doseRepository;
    @Autowired private NotificationRepository notificationRepository;

    private User patient;
    private Medicine medicine;
    private MedicineSchedule schedule;

    @BeforeEach
    void setUp() {
        patient = new User();
        patient.setFullName("Notif Test Patient");
        patient.setPhoneNumber("9555000001");
        patient.setPasswordHash("hashed");
        patient.setRole(Role.PATIENT);
        patient.setPreferredLanguage("hi");
        patient.setTimezone("Asia/Kolkata");
        patient = userRepository.save(patient);

        medicine = new Medicine();
        medicine.setPatient(patient);
        medicine.setCreatedBy(patient);
        medicine.setName("Paracetamol");
        medicine.setDosage("500mg");
        medicine.setIsActive(true);
        medicine = medicineRepository.save(medicine);

        LocalTime dueTime = LocalTime.now(ZoneId.of("Asia/Kolkata")).minusMinutes(1);
        schedule = new MedicineSchedule();
        schedule.setMedicine(medicine);
        schedule.setScheduleType(ScheduleType.DAILY);
        schedule.setTimeOfDay(LocalTime.of(dueTime.getHour(), dueTime.getMinute()));
        schedule.setIsActive(true);
        schedule = scheduleRepository.save(schedule);
    }

    @Test
    void dueDose_triggersLocalizedNotificationOnce_noDuplicates() {
        int firstRun = reminderSchedulerService.processReminders();
        assertTrue(firstRun >= 1, "Expected at least 1 reminder notification");

        List<NotificationLog> notifs = notificationRepository.findByUserIdOrderByCreatedAtDesc(patient.getId());
        assertEquals(1, notifs.size());
        assertEquals(NotificationType.DOSE_REMINDER, notifs.get(0).getNotificationType());
        assertTrue(notifs.get(0).getTitle().contains("Paracetamol"));

        // Second run must NOT create a duplicate notification
        int secondRun = reminderSchedulerService.processReminders();
        assertEquals(0, secondRun);
        assertEquals(1, notificationRepository.findByUserIdOrderByCreatedAtDesc(patient.getId()).size());
    }

    @Test
    void snoozedDose_whenSnoozeExpires_triggersReminderAgain() {
        LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Kolkata"));

        DoseRecord dose = new DoseRecord();
        dose.setPatient(patient);
        dose.setMedicine(medicine);
        dose.setSchedule(schedule);
        dose.setScheduledTime(now.minusMinutes(15));
        dose.setStatus(DoseStatus.SNOOZED);
        dose.setSnoozeUntil(now.minusMinutes(1));
        dose.setLastRemindedAt(now.minusMinutes(15));
        dose.setSnoozeCount(1);
        dose.setAttemptCount(1);
        dose = doseRepository.save(dose);

        reminderSchedulerService.processReminders();

        final Long doseId = dose.getId();
        List<NotificationLog> notifs = notificationRepository.findByUserIdOrderByCreatedAtDesc(patient.getId());
        assertTrue(notifs.stream().anyMatch(n ->
                n.getNotificationType() == NotificationType.DOSE_REMINDER &&
                doseId.equals(n.getReferenceId())));
    }

    @Test
    void expiredResponseWindow_marksDoseMissedAndNotifies() {
        LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Kolkata"));

        DoseRecord dose = new DoseRecord();
        dose.setPatient(patient);
        dose.setMedicine(medicine);
        dose.setSchedule(schedule);
        dose.setScheduledTime(now.minusHours(3));
        dose.setStatus(DoseStatus.PENDING);
        dose = doseRepository.save(dose);

        reminderSchedulerService.processReminders();

        DoseRecord reloaded = doseRepository.findById(dose.getId()).orElseThrow();
        assertEquals(DoseStatus.MISSED, reloaded.getStatus());
        assertTrue(notificationRepository.existsByUserIdAndNotificationTypeAndReferenceId(
                patient.getId(), NotificationType.DOSE_MISSED, dose.getId()));
    }
}
