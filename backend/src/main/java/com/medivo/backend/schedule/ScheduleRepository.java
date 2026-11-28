package com.medivo.backend.schedule;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ScheduleRepository extends JpaRepository<MedicineSchedule, Long> {

    List<MedicineSchedule> findByMedicineIdAndIsActiveTrue(Long medicineId);

    @Query("""
        SELECT s FROM MedicineSchedule s
        JOIN FETCH s.medicine m
        WHERE m.patient.id = :patientId
          AND s.isActive = true
          AND m.isActive = true
    """)
    List<MedicineSchedule> findActiveSchedulesByPatientId(@Param("patientId") Long patientId);

    @Query("""
        SELECT s FROM MedicineSchedule s
        JOIN FETCH s.medicine m
        WHERE m.id = :medicineId
          AND s.isActive = true
        ORDER BY s.timeOfDay ASC
    """)
    List<MedicineSchedule> findActiveByMedicineId(@Param("medicineId") Long medicineId);

    @Query("""
        SELECT s FROM MedicineSchedule s
        JOIN FETCH s.medicine m
        JOIN FETCH m.patient p
        WHERE s.isActive = true
          AND m.isActive = true
          AND p.isActive = true
    """)
    List<MedicineSchedule> findAllActiveSchedulesWithPatient();
}
