package com.medivo.backend.notification;

import com.medivo.backend.caregiver.LinkStatus;
import com.medivo.backend.caregiver.PatientCaregiverLink;
import com.medivo.backend.caregiver.PatientCaregiverRepository;
import com.medivo.backend.dose.DoseRecord;
import com.medivo.backend.dose.DoseRepository;
import com.medivo.backend.dose.DoseService;
import com.medivo.backend.dose.DoseStatus;
import com.medivo.backend.reminder.ReminderPreference;
import com.medivo.backend.reminder.ReminderPreferenceRepository;
import com.medivo.backend.schedule.MedicineSchedule;
import com.medivo.backend.schedule.ScheduleRepository;
import com.medivo.backend.user.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class ReminderSchedulerService {

    private static final Logger log = LoggerFactory.getLogger(ReminderSchedulerService.class);
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final int DEFAULT_RESPONSE_WINDOW_MINUTES = 120;

    private final ScheduleRepository scheduleRepository;
    private final DoseService doseService;
    private final DoseRepository doseRepository;
    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;
    private final ReminderPreferenceRepository preferenceRepository;
    private final PatientCaregiverRepository linkRepository;

    public ReminderSchedulerService(ScheduleRepository scheduleRepository,
                                    DoseService doseService,
                                    DoseRepository doseRepository,
                                    NotificationService notificationService,
                                    NotificationRepository notificationRepository,
                                    ReminderPreferenceRepository preferenceRepository,
                                    PatientCaregiverRepository linkRepository) {
        this.scheduleRepository = scheduleRepository;
        this.doseService = doseService;
        this.doseRepository = doseRepository;
        this.notificationService = notificationService;
        this.notificationRepository = notificationRepository;
        this.preferenceRepository = preferenceRepository;
        this.linkRepository = linkRepository;
    }

    @Scheduled(fixedRate = 30000)
    @Transactional
    public void scheduledTick() {
        int sent = processReminders();
        if (sent > 0) {
            log.info("MEDIVO ReminderScheduler dispatched {} notification(s)", sent);
        }
    }

    @Transactional
    public int processReminders() {
        // 1. Ensure today's doses are generated for every active schedule in each patient's timezone
        List<MedicineSchedule> activeSchedules = scheduleRepository.findAllActiveSchedulesWithPatient();
        Map<Long, User> patientsById = new LinkedHashMap<>();
        for (MedicineSchedule schedule : activeSchedules) {
            User patient = schedule.getMedicine().getPatient();
            patientsById.putIfAbsent(patient.getId(), patient);
        }
        for (User patient : patientsById.values()) {
            ZoneId zone = doseService.resolveZone(patient);
            LocalDate today = LocalDate.now(zone);
            doseService.generateDosesForDate(patient.getId(), today);
        }

        // 2. Evaluate all PENDING and SNOOZED doses
        List<DoseRecord> activeDoses = doseRepository.findByStatusInWithDetails(
                List.of(DoseStatus.PENDING, DoseStatus.SNOOZED));

        int sentCount = 0;

        for (DoseRecord dose : activeDoses) {
            User patient = dose.getPatient();
            ZoneId zone = doseService.resolveZone(patient);
            LocalDateTime now = LocalDateTime.now(zone);

            Optional<ReminderPreference> prefOpt = preferenceRepository.findByPatientId(patient.getId());
            int responseWindow = prefOpt
                    .map(ReminderPreference::getResponseWindowMinutes)
                    .orElse(DEFAULT_RESPONSE_WINDOW_MINUTES);
            String lang = prefOpt
                    .map(ReminderPreference::getPreferredLanguage)
                    .orElse(patient.getPreferredLanguage() != null ? patient.getPreferredLanguage() : "en");

            LocalDateTime scheduledTime = dose.getScheduledTime();

            // Check if response window has expired -> mark MISSED and notify patient + caregivers
            if (now.isAfter(scheduledTime.plusMinutes(responseWindow))) {
                dose.setStatus(DoseStatus.MISSED);
                doseRepository.save(dose);

                if (!notificationRepository.existsByUserIdAndNotificationTypeAndReferenceId(
                        patient.getId(), NotificationType.DOSE_MISSED, dose.getId())) {
                    String medName = dose.getMedicine().getName();
                    String timeStr = scheduledTime.format(TIME_FMT);
                    String[] missedMsg = buildMissedMessage(lang, medName, timeStr);
                    notificationService.createNotification(
                            patient, NotificationType.DOSE_MISSED, missedMsg[0], missedMsg[1], dose.getId());
                    sentCount++;
                }

                List<PatientCaregiverLink> links = linkRepository.findByPatientIdAndStatus(patient.getId(), LinkStatus.ACTIVE);
                for (PatientCaregiverLink link : links) {
                    User caregiver = link.getCaregiver();
                    if (!notificationRepository.existsByUserIdAndNotificationTypeAndReferenceId(
                            caregiver.getId(), NotificationType.CAREGIVER_ALERT, dose.getId())) {
                        String caregiverLang = caregiver.getPreferredLanguage() != null ? caregiver.getPreferredLanguage() : "en";
                        String[] alertMsg = buildCaregiverAlertMessage(
                                caregiverLang, patient.getFullName(), dose.getMedicine().getName(), scheduledTime.format(TIME_FMT));
                        notificationService.createNotification(
                                caregiver, NotificationType.CAREGIVER_ALERT, alertMsg[0], alertMsg[1], dose.getId());
                        sentCount++;
                    }
                }
                continue;
            }

            // Only trigger due reminders for today (or within the active window)
            if (dose.getStatus() == DoseStatus.PENDING && !scheduledTime.isAfter(now)) {
                boolean alreadyNotified = dose.getLastRemindedAt() != null
                        || notificationRepository.existsByUserIdAndNotificationTypeAndReferenceId(
                                patient.getId(), NotificationType.DOSE_REMINDER, dose.getId());
                if (!alreadyNotified) {
                    String medName = dose.getMedicine().getName();
                    String dosage = dose.getMedicine().getDosage() != null ? dose.getMedicine().getDosage() : "";
                    String timeStr = scheduledTime.format(TIME_FMT);
                    String[] msg = buildReminderMessage(lang, medName, dosage, timeStr, false);

                    notificationService.createNotification(
                            patient, NotificationType.DOSE_REMINDER, msg[0], msg[1], dose.getId());
                    dose.setLastRemindedAt(now);
                    dose.setAttemptCount((dose.getAttemptCount() == null ? 0 : dose.getAttemptCount()) + 1);
                    doseRepository.save(dose);
                    sentCount++;
                }
            } else if (dose.getStatus() == DoseStatus.SNOOZED
                    && dose.getSnoozeUntil() != null
                    && !dose.getSnoozeUntil().isAfter(now)) {
                boolean alreadyRemindedForSnooze = dose.getLastRemindedAt() != null
                        && !dose.getLastRemindedAt().isBefore(dose.getSnoozeUntil());
                if (!alreadyRemindedForSnooze) {
                    String medName = dose.getMedicine().getName();
                    String dosage = dose.getMedicine().getDosage() != null ? dose.getMedicine().getDosage() : "";
                    String timeStr = scheduledTime.format(TIME_FMT);
                    String[] msg = buildReminderMessage(lang, medName, dosage, timeStr, true);

                    notificationService.createNotification(
                            patient, NotificationType.DOSE_REMINDER, msg[0], msg[1], dose.getId());
                    dose.setLastRemindedAt(now);
                    dose.setAttemptCount((dose.getAttemptCount() == null ? 0 : dose.getAttemptCount()) + 1);
                    doseRepository.save(dose);
                    sentCount++;
                }
            }
        }

        return sentCount;
    }

    private String[] buildReminderMessage(String lang, String medName, String dosage, String timeStr, boolean isSnooze) {
        String dosePart = dosage.isBlank() ? "" : " (" + dosage + ")";
        if ("hi".equals(lang)) {
            String title = isSnooze
                    ? "स्नूज़ रिमाइंडर: " + medName
                    : "दवा का समय: " + medName;
            String body = "कृपया " + medName + dosePart + " लें (निर्धारित समय: " + timeStr + ")।";
            return new String[]{title, body};
        } else if ("te".equals(lang)) {
            String title = isSnooze
                    ? "స్నూజ్ రిమైండర్: " + medName
                    : "మందు వేసుకునే సమయం: " + medName;
            String body = "దయచేసి " + medName + dosePart + " వేసుకోండి (సమయం: " + timeStr + ").";
            return new String[]{title, body};
        } else {
            String title = isSnooze
                    ? "Snooze Reminder: " + medName
                    : "Time for " + medName;
            String body = "Please take " + medName + dosePart + " scheduled at " + timeStr + ".";
            return new String[]{title, body};
        }
    }

    private String[] buildMissedMessage(String lang, String medName, String timeStr) {
        if ("hi".equals(lang)) {
            return new String[]{
                    "दवा छूट गई: " + medName,
                    timeStr + " पर निर्धारित " + medName + " की खुराक छूट गई है।"
            };
        } else if ("te".equals(lang)) {
            return new String[]{
                    "మందు తప్పిపోయింది: " + medName,
                    timeStr + " కు ఉన్న " + medName + " మోతాదు తప్పిపోయింది."
            };
        } else {
            return new String[]{
                    "Missed Dose: " + medName,
                    "You missed your " + medName + " dose scheduled at " + timeStr + "."
            };
        }
    }

    private String[] buildCaregiverAlertMessage(String lang, String patientName, String medName, String timeStr) {
        String pName = patientName != null ? patientName : "Patient";
        if ("hi".equals(lang)) {
            return new String[]{
                    "केयरगिवर अलर्ट: " + pName,
                    pName + " ने " + timeStr + " पर " + medName + " की खुराक नहीं ली है।"
            };
        } else if ("te".equals(lang)) {
            return new String[]{
                    "కేర్‌గివర్ అలర్ట్: " + pName,
                    pName + " " + timeStr + " కు " + medName + " మోతాదు తీసుకోలేదు."
            };
        } else {
            return new String[]{
                    "Missed Dose Alert: " + pName,
                    pName + " missed " + medName + " scheduled at " + timeStr + "."
            };
        }
    }
}
