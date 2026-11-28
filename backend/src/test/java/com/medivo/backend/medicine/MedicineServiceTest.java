package com.medivo.backend.medicine;

import com.medivo.backend.auth.dto.RegisterRequest;
import com.medivo.backend.caregiver.CaregiverService;
import com.medivo.backend.medicine.dto.CreateMedicineRequest;
import com.medivo.backend.medicine.dto.MedicineResponse;
import com.medivo.backend.medicine.dto.UpdateMedicineRequest;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import com.medivo.backend.user.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class MedicineServiceTest {

    @Autowired
    private MedicineService medicineService;

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CaregiverService caregiverService;

    private User patient;
    private User caregiver;
    private User stranger;

    @BeforeEach
    void setUp() {
        // Create a patient
        RegisterRequest patientReq = new RegisterRequest();
        patientReq.setPhoneNumber("9500000001");
        patientReq.setPassword("pass1234");
        patientReq.setFullName("Test Patient");
        patientReq.setRole(Role.PATIENT);
        patient = userService.registerPatientOrCaregiver(patientReq);

        // Create a caregiver
        RegisterRequest caregiverReq = new RegisterRequest();
        caregiverReq.setPhoneNumber("9500000002");
        caregiverReq.setPassword("pass1234");
        caregiverReq.setFullName("Test Caregiver");
        caregiverReq.setRole(Role.CAREGIVER);
        caregiver = userService.registerPatientOrCaregiver(caregiverReq);

        // Create a stranger caregiver (no link to patient)
        RegisterRequest strangerReq = new RegisterRequest();
        strangerReq.setPhoneNumber("9500000003");
        strangerReq.setPassword("pass1234");
        strangerReq.setFullName("Stranger Caregiver");
        strangerReq.setRole(Role.CAREGIVER);
        stranger = userService.registerPatientOrCaregiver(strangerReq);

        // Create ACTIVE link between caregiver and patient
        caregiverService.invitePatient(caregiver.getId(), patient.getPhoneNumber());
        // Accept invite - need to find the link
        var pending = caregiverService.getPendingInvitesForPatient(patient.getId());
        if (!pending.isEmpty()) {
            caregiverService.acceptInvite(patient.getId(), pending.get(0).getLinkId());
        }
    }

    @Test
    void patientCanCreateOwnMedicine() {
        CreateMedicineRequest req = new CreateMedicineRequest();
        req.setPatientPhoneNumber(patient.getPhoneNumber());
        req.setName("Paracetamol");
        req.setDosage("500mg");
        req.setInstructions("Take after food");

        MedicineResponse response = medicineService.createMedicine(patient, req);

        assertNotNull(response.getId());
        assertEquals("Paracetamol", response.getName());
        assertEquals("500mg", response.getDosage());
        assertEquals(patient.getId(), response.getPatientId());
        assertTrue(response.getIsActive());
    }

    @Test
    void caregiverWithActiveLinkCanCreateMedicine() {
        CreateMedicineRequest req = new CreateMedicineRequest();
        req.setPatientPhoneNumber(patient.getPhoneNumber());
        req.setName("Metformin");
        req.setDosage("850mg");

        MedicineResponse response = medicineService.createMedicine(caregiver, req);

        assertNotNull(response.getId());
        assertEquals("Metformin", response.getName());
        assertEquals(patient.getId(), response.getPatientId());
    }

    @Test
    void strangerCaregiverCannotCreateMedicine() {
        CreateMedicineRequest req = new CreateMedicineRequest();
        req.setPatientPhoneNumber(patient.getPhoneNumber());
        req.setName("Aspirin");

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> medicineService.createMedicine(stranger, req)
        );
        assertTrue(ex.getMessage().contains("do not have permission"));
    }

    @Test
    void duplicateMedicineNameRejected() {
        CreateMedicineRequest req = new CreateMedicineRequest();
        req.setPatientPhoneNumber(patient.getPhoneNumber());
        req.setName("Insulin");

        medicineService.createMedicine(patient, req);

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> medicineService.createMedicine(patient, req)
        );
        assertTrue(ex.getMessage().contains("already exists"));
    }

    @Test
    void patientCanListOwnMedicines() {
        CreateMedicineRequest req1 = new CreateMedicineRequest();
        req1.setPatientPhoneNumber(patient.getPhoneNumber());
        req1.setName("Med A");
        medicineService.createMedicine(patient, req1);

        CreateMedicineRequest req2 = new CreateMedicineRequest();
        req2.setPatientPhoneNumber(patient.getPhoneNumber());
        req2.setName("Med B");
        medicineService.createMedicine(patient, req2);

        List<MedicineResponse> list = medicineService.listMedicines(patient);
        assertEquals(2, list.size());
    }

    @Test
    void deactivatedMedicineNotInList() {
        CreateMedicineRequest req = new CreateMedicineRequest();
        req.setPatientPhoneNumber(patient.getPhoneNumber());
        req.setName("ToDeactivate");
        MedicineResponse created = medicineService.createMedicine(patient, req);

        medicineService.deactivateMedicine(patient, created.getId());

        List<MedicineResponse> list = medicineService.listMedicines(patient);
        assertTrue(list.stream().noneMatch(m -> m.getName().equals("ToDeactivate")));
    }

    @Test
    void updateMedicineChangesFields() {
        CreateMedicineRequest create = new CreateMedicineRequest();
        create.setPatientPhoneNumber(patient.getPhoneNumber());
        create.setName("Original");
        create.setDosage("100mg");
        MedicineResponse created = medicineService.createMedicine(patient, create);

        UpdateMedicineRequest update = new UpdateMedicineRequest();
        update.setDosage("200mg");
        update.setInstructions("Take with water");

        MedicineResponse updated = medicineService.updateMedicine(patient, created.getId(), update);
        assertEquals("200mg", updated.getDosage());
        assertEquals("Original", updated.getName()); // name unchanged
    }
}
