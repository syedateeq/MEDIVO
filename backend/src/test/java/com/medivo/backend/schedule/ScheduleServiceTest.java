package com.medivo.backend.schedule;

import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.medicine.MedicineRepository;
import com.medivo.backend.schedule.dto.BatchCreateScheduleRequest;
import com.medivo.backend.schedule.dto.ScheduleResponse;
import com.medivo.backend.schedule.dto.UpdateScheduleRequest;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
@TestPropertySource(properties = "medivo.scheduler.enabled=false")
class ScheduleServiceTest {

    @Autowired private ScheduleService scheduleService;
    @Autowired private UserRepository userRepository;
    @Autowired private MedicineRepository medicineRepository;

    private User patient;
    private User otherPatient;
    private Medicine medicine;

    @BeforeEach
    void setUp() {
        patient = new User();
        patient.setFullName("Schedule Test Patient");
        patient.setPhoneNumber("9666000001");
        patient.setPasswordHash("hashed");
        patient.setRole(Role.PATIENT);
        patient = userRepository.save(patient);

        otherPatient = new User();
        otherPatient.setFullName("Other Patient");
        otherPatient.setPhoneNumber("9666000002");
        otherPatient.setPasswordHash("hashed");
        otherPatient.setRole(Role.PATIENT);
        otherPatient = userRepository.save(otherPatient);

        medicine = new Medicine();
        medicine.setPatient(patient);
        medicine.setCreatedBy(patient);
        medicine.setName("Metformin");
        medicine.setDosage("500mg");
        medicine.setIsActive(true);
        medicine = medicineRepository.save(medicine);
    }

    @Test
    void morningOnlySchedule_createdIn24HourFormat() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.DAILY);
        req.setTimesOfDay(List.of("08:00"));

        List<ScheduleResponse> res = scheduleService.createSchedulesBatch(patient, req);
        assertEquals(1, res.size());
        assertEquals("08:00", res.get(0).getTimeOfDay().toString().substring(0, 5));
    }

    @Test
    void eveningOnlySchedule_createdIn24HourFormat() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.DAILY);
        req.setTimesOfDay(List.of("20:00"));

        List<ScheduleResponse> res = scheduleService.createSchedulesBatch(patient, req);
        assertEquals(1, res.size());
        assertEquals("20:00", res.get(0).getTimeOfDay().toString().substring(0, 5));
    }

    @Test
    void multipleDailyTimings_morningAfternoonEvening() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.DAILY);
        req.setTimesOfDay(List.of("20:00", "08:00", "14:00"));

        List<ScheduleResponse> res = scheduleService.createSchedulesBatch(patient, req);
        assertEquals(3, res.size());
        assertEquals("08:00", res.get(0).getTimeOfDay().toString().substring(0, 5));
        assertEquals("14:00", res.get(1).getTimeOfDay().toString().substring(0, 5));
        assertEquals("20:00", res.get(2).getTimeOfDay().toString().substring(0, 5));
    }

    @Test
    void specificWeekdays_normalizedAndValidated() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.SPECIFIC_DAYS);
        req.setTimesOfDay(List.of("09:30"));
        req.setDaysOfWeek("fri, mon, wed");

        List<ScheduleResponse> res = scheduleService.createSchedulesBatch(patient, req);
        assertEquals(1, res.size());
        assertEquals("MON,WED,FRI", res.get(0).getDaysOfWeek());
    }

    @Test
    void invalidWeekday_throwsException() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.SPECIFIC_DAYS);
        req.setTimesOfDay(List.of("09:30"));
        req.setDaysOfWeek("MON,FUNDAY");

        assertThrows(IllegalArgumentException.class, () -> scheduleService.createSchedulesBatch(patient, req));
    }

    @Test
    void duplicateTimesInBatchOrExisting_throwsException() {
        BatchCreateScheduleRequest dupInBatch = new BatchCreateScheduleRequest();
        dupInBatch.setMedicineId(medicine.getId());
        dupInBatch.setScheduleType(ScheduleType.DAILY);
        dupInBatch.setTimesOfDay(List.of("08:00", "08:00"));
        assertThrows(IllegalArgumentException.class, () -> scheduleService.createSchedulesBatch(patient, dupInBatch));

        BatchCreateScheduleRequest first = new BatchCreateScheduleRequest();
        first.setMedicineId(medicine.getId());
        first.setScheduleType(ScheduleType.DAILY);
        first.setTimesOfDay(List.of("08:00"));
        scheduleService.createSchedulesBatch(patient, first);

        BatchCreateScheduleRequest conflict = new BatchCreateScheduleRequest();
        conflict.setMedicineId(medicine.getId());
        conflict.setScheduleType(ScheduleType.DAILY);
        conflict.setTimesOfDay(List.of("08:00"));
        assertThrows(IllegalArgumentException.class, () -> scheduleService.createSchedulesBatch(patient, conflict));
    }

    @Test
    void editAndDeleteSingleSchedule_doesNotAffectOtherSchedules() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.DAILY);
        req.setTimesOfDay(List.of("08:00", "20:00"));
        List<ScheduleResponse> created = scheduleService.createSchedulesBatch(patient, req);

        Long morningId = created.get(0).getId();
        Long eveningId = created.get(1).getId();

        // Edit morning schedule to 09:00 SPECIFIC_DAYS
        UpdateScheduleRequest updateReq = new UpdateScheduleRequest();
        updateReq.setScheduleType(ScheduleType.SPECIFIC_DAYS);
        updateReq.setTimeOfDay("09:00");
        updateReq.setDaysOfWeek("MON,FRI");
        ScheduleResponse updated = scheduleService.updateSchedule(patient, morningId, updateReq);

        assertEquals("09:00", updated.getTimeOfDay().toString().substring(0, 5));
        assertEquals("MON,FRI", updated.getDaysOfWeek());

        // Delete evening schedule -> morning schedule remains intact
        scheduleService.deactivateSchedule(patient, eveningId);
        List<ScheduleResponse> remaining = scheduleService.getSchedulesByMedicine(patient, medicine.getId());
        assertEquals(1, remaining.size());
        assertEquals(morningId, remaining.get(0).getId());
    }

    @Test
    void unauthorizedUser_cannotEditSchedule() {
        BatchCreateScheduleRequest req = new BatchCreateScheduleRequest();
        req.setMedicineId(medicine.getId());
        req.setScheduleType(ScheduleType.DAILY);
        req.setTimesOfDay(List.of("08:00"));
        Long scheduleId = scheduleService.createSchedulesBatch(patient, req).get(0).getId();

        UpdateScheduleRequest updateReq = new UpdateScheduleRequest();
        updateReq.setScheduleType(ScheduleType.DAILY);
        updateReq.setTimeOfDay("10:00");

        assertThrows(IllegalArgumentException.class,
                () -> scheduleService.updateSchedule(otherPatient, scheduleId, updateReq));
    }
}
