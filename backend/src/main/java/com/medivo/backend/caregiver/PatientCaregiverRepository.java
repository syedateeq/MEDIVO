package com.medivo.backend.caregiver;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PatientCaregiverRepository extends JpaRepository<PatientCaregiverLink, Long> {

    Optional<PatientCaregiverLink> findByPatientIdAndCaregiverId(Long patientId, Long caregiverId);

    List<PatientCaregiverLink> findByPatientIdAndStatus(Long patientId, LinkStatus status);

    List<PatientCaregiverLink> findByCaregiverIdAndStatus(Long caregiverId, LinkStatus status);

    @Query("""
        SELECT l FROM PatientCaregiverLink l
        JOIN FETCH l.patient
        JOIN FETCH l.caregiver
        WHERE (l.patient.id = :userId OR l.caregiver.id = :userId)
          AND l.status = :status
    """)
    List<PatientCaregiverLink> findAllForUserByStatus(
            @Param("userId") Long userId,
            @Param("status") LinkStatus status);

    boolean existsByPatientIdAndCaregiverId(Long patientId, Long caregiverId);
}