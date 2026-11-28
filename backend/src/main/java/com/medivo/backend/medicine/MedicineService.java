package com.medivo.backend.medicine;

import com.medivo.backend.caregiver.LinkStatus;
import com.medivo.backend.caregiver.PatientCaregiverRepository;
import com.medivo.backend.medicine.dto.CreateMedicineRequest;
import com.medivo.backend.medicine.dto.MedicineResponse;
import com.medivo.backend.medicine.dto.UpdateMedicineRequest;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class MedicineService {

    private final MedicineRepository medicineRepository;
    private final UserRepository userRepository;
    private final PatientCaregiverRepository linkRepository;

    public MedicineService(MedicineRepository medicineRepository,
                           UserRepository userRepository,
                           PatientCaregiverRepository linkRepository) {
        this.medicineRepository = medicineRepository;
        this.userRepository = userRepository;
        this.linkRepository = linkRepository;
    }

    @Transactional
    public MedicineResponse createMedicine(User caller, CreateMedicineRequest request) {
        User patient = userRepository.findByPhoneNumber(request.getPatientPhoneNumber())
                .orElseThrow(() -> new IllegalArgumentException("Patient not found with phone: " + request.getPatientPhoneNumber()));

        if (patient.getRole() != Role.PATIENT) {
            throw new IllegalArgumentException("Target user is not a patient");
        }

        verifyCallerCanManagePatient(caller, patient);

        if (medicineRepository.existsByPatientIdAndNameIgnoreCase(patient.getId(), request.getName())) {
            throw new IllegalArgumentException("Medicine '" + request.getName() + "' already exists for this patient");
        }

        Medicine medicine = new Medicine();
        medicine.setPatient(patient);
        medicine.setName(request.getName());
        medicine.setDosage(request.getDosage());
        medicine.setInstructions(request.getInstructions());
        medicine.setCreatedBy(caller);
        medicine.setIsActive(true);

        medicine = medicineRepository.save(medicine);
        return mapToResponse(medicine);
    }

    @Transactional(readOnly = true)
    public List<MedicineResponse> listMedicines(User caller) {
        if (caller.getRole() == Role.PATIENT) {
            return medicineRepository.findByPatientIdAndIsActiveTrue(caller.getId())
                    .stream().map(this::mapToResponse).toList();
        } else {
            // Caregiver: get all active-linked patients' medicines
            List<Long> patientIds = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .map(link -> link.getPatient().getId())
                    .toList();

            return patientIds.stream()
                    .flatMap(pid -> medicineRepository.findByPatientIdAndIsActiveTrue(pid).stream())
                    .map(this::mapToResponse)
                    .toList();
        }
    }

    @Transactional(readOnly = true)
    public MedicineResponse getMedicine(User caller, Long medicineId) {
        Medicine medicine = medicineRepository.findById(medicineId)
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        verifyCallerCanManagePatient(caller, medicine.getPatient());
        return mapToResponse(medicine);
    }

    @Transactional
    public MedicineResponse updateMedicine(User caller, Long medicineId, UpdateMedicineRequest request) {
        Medicine medicine = medicineRepository.findById(medicineId)
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        if (!medicine.getIsActive()) {
            throw new IllegalArgumentException("Cannot update a deactivated medicine");
        }

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        if (request.getName() != null && !request.getName().isBlank()) {
            if (!medicine.getName().equalsIgnoreCase(request.getName()) &&
                    medicineRepository.existsByPatientIdAndNameIgnoreCase(medicine.getPatient().getId(), request.getName())) {
                throw new IllegalArgumentException("Medicine '" + request.getName() + "' already exists for this patient");
            }
            medicine.setName(request.getName());
        }
        if (request.getDosage() != null) {
            medicine.setDosage(request.getDosage());
        }
        if (request.getInstructions() != null) {
            medicine.setInstructions(request.getInstructions());
        }

        medicine = medicineRepository.save(medicine);
        return mapToResponse(medicine);
    }

    @Transactional
    public void deactivateMedicine(User caller, Long medicineId) {
        Medicine medicine = medicineRepository.findById(medicineId)
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        medicine.setIsActive(false);
        medicineRepository.save(medicine);
    }

    // --- Authorization helper ---

    private void verifyCallerCanManagePatient(User caller, User patient) {
        if (caller.getId().equals(patient.getId())) {
            return; // Patient managing own medicines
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
        throw new IllegalArgumentException("You do not have permission to manage medicines for this patient");
    }

    private MedicineResponse mapToResponse(Medicine medicine) {
        return new MedicineResponse(
                medicine.getId(),
                medicine.getPatient().getId(),
                medicine.getPatient().getFullName(),
                medicine.getName(),
                medicine.getDosage(),
                medicine.getInstructions(),
                medicine.getIsActive(),
                medicine.getCreatedAt()
        );
    }
}
