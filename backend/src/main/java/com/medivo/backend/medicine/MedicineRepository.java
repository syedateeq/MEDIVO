package com.medivo.backend.medicine;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MedicineRepository extends JpaRepository<Medicine, Long> {

    List<Medicine> findByPatientIdAndIsActiveTrue(Long patientId);

    Optional<Medicine> findByIdAndPatientId(Long id, Long patientId);

    boolean existsByPatientIdAndNameIgnoreCase(Long patientId, String name);
}
