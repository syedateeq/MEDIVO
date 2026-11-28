package com.medivo.backend.dose;

import com.medivo.backend.auth.dto.RegisterRequest;
import com.medivo.backend.caregiver.CaregiverService;
import com.medivo.backend.dose.dto.DoseActionRequest;
import com.medivo.backend.dose.dto.DoseResponse;
import com.medivo.backend.medicine.MedicineService;
import com.medivo.backend.medicine.dto.CreateMedicineRequest;
import com.medivo.backend.medicine.dto.MedicineResponse;
import com.medivo.backend.schedule.ScheduleService;
import com.medivo.backend.schedule.ScheduleType;
import com.medivo.backend.schedule.dto.CreateScheduleRequest;
import com.medivo.backend.schedule.dto.ScheduleResponse;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class DoseServiceTest {

    @Autowired private DoseService doseService;
    @Autowired private MedicineService medicineService;
    @Autowired private ScheduleService scheduleService;
    @Autowired private UserService userService;
    @Autowired private CaregiverService caregiverService;

    private User patient;
    private User caregiver;
    private MedicineResponse medicine;
    private ScheduleResponse schedule;

    @BeforeEach
    void setUp() {
        RegisterRequest patientReq = new RegisterRequest();
        patientReq.setPhoneNumber("9600000001");
        patientReq.setPassword("pass1234");
        patientReq.setFullName("Dose Test Patient");
        patientReq.setRole(Role.PATIENT);
        patient = userService.registerPatientOrCaregiver(patientReq);

        RegisterRequest caregiverReq = new RegisterRequest();
        caregiverReq.setPhoneNumber("9600000002");
        caregiverReq.setPassword("pass1234");
        caregiverReq.setFullName("Dose Test Caregiver");
        caregiverReq.setRole(Role.CAREGIVER);
        caregiver = userService.registerPatientOrCaregiver(caregiverReq);

        // Link caregiver to patient
        caregiverService.invitePatient(caregiver.getId(), patient.getPhoneNumber());
        var pending = caregiverService.getPendingInvitesForPatient(patient.getId());
        caregiverService.acceptInvite(patient.getId(), pending.get(0).getLinkId());

        // Create medicine
        CreateMedicineRequest medReq = new CreateMedicineRequest();
        medReq.setPatientPhoneNumber(patient.getPhoneNumber());
        medReq.setName("Test Medicine");
        medReq.setDosage("500mg");
        medicine = medicineService.createMedicine(patient, medReq);

        // Create daily schedule at 08:00
        CreateScheduleRequest schedReq = new CreateScheduleRequest();
        schedReq.setMedicineId(medicine.getId());
        schedReq.setScheduleType(ScheduleType.DAILY);
        schedReq.setTimeOfDay("08:00");
        schedule = scheduleService.createSchedule(patient, schedReq);
    }

    @Test
    void generateDosesCreatesRecords() {
        List<DoseResponse> doses = doseService.generateDosesForDate(patient.getId(), LocalDate.now());
        assertFalse(doses.isEmpty());
        assertEquals(DoseStatus.PENDING, doses.get(0).getStatus());
        assertEquals(medicine.getId(), doses.get(0).getMedicineId());
    }

    @Test
    void generateDosesIsIdempotent() {
        List<DoseResponse> first = doseService.generateDosesForDate(patient.getId(), LocalDate.now());
        List<DoseResponse> second = doseService.generateDosesForDate(patient.getId(), LocalDate.now());
        assertEquals(first.size(), second.size());
        assertEquals(first.get(0).getId(), second.get(0).getId());
    }

    @Test
    void confirmDoseChangesStatus() {
        List<DoseResponse> doses = doseService.generateDosesForDate(patient.getId(), LocalDate.now());
        DoseActionRequest action = new DoseActionRequest();
        action.setDoseId(doses.get(0).getId());

        DoseResponse confirmed = doseService.confirmDose(patient, action);
        assertEquals(DoseStatus.TAKEN_CONFIRMED, confirmed.getStatus());
        assertNotNull(confirmed.getActionTime());
    }

    @Test
    void snoozeDoseUpdatesExistingRecord() {
        List<DoseResponse> doses = doseService.generateDosesForDate(patient.getId(), LocalDate.now());
        DoseActionRequest action = new DoseActionRequest();
        action.setDoseId(doses.get(0).getId());
        action.setSnoozeDurationMinutes(15);

        DoseResponse snoozed = doseService.snoozeDose(patient, action);
        assertEquals(DoseStatus.SNOOZED, snoozed.getStatus());
        assertEquals(1, snoozed.getSnoozeCount());
    }

    @Test
    void patientConfirmationTakesPriorityOverCaregiverSkip() {
        List<DoseResponse> doses = doseService.generateDosesForDate(patient.getId(), LocalDate.now());

        // Patient confirms first
        DoseActionRequest confirmAction = new DoseActionRequest();
        confirmAction.setDoseId(doses.get(0).getId());
        doseService.confirmDose(patient, confirmAction);

        // Caregiver tries to skip — should fail
        DoseActionRequest skipAction = new DoseActionRequest();
        skipAction.setDoseId(doses.get(0).getId());
        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> doseService.skipByCaregiverAction(caregiver, skipAction)
        );
        assertTrue(ex.getMessage().contains("already confirmed"));
    }
}
