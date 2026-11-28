package com.medivo.backend.dose;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface DoseRepository extends JpaRepository<DoseRecord, Long> {

    List<DoseRecord> findByPatientIdAndScheduledTimeBetweenOrderByScheduledTimeAsc(
            Long patientId, LocalDateTime start, LocalDateTime end);

    List<DoseRecord> findByPatientIdAndStatusOrderByScheduledTimeDesc(
            Long patientId, DoseStatus status);

    @Query("""
        SELECT d FROM DoseRecord d
        JOIN FETCH d.medicine
        WHERE d.patient.id = :patientId
          AND d.scheduledTime BETWEEN :start AND :end
        ORDER BY d.scheduledTime ASC
    """)
    List<DoseRecord> findDoseHistoryForPatient(
            @Param("patientId") Long patientId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    Optional<DoseRecord> findByScheduleIdAndScheduledTime(Long scheduleId, LocalDateTime scheduledTime);

    List<DoseRecord> findByPatientIdAndStatusIn(Long patientId, List<DoseStatus> statuses);

    @Query("""
        SELECT d FROM DoseRecord d
        JOIN FETCH d.medicine
        JOIN FETCH d.patient
        WHERE d.patient.id = :patientId
          AND d.status = :status
        ORDER BY d.scheduledTime DESC
    """)
    List<DoseRecord> findByPatientAndStatusFetched(
            @Param("patientId") Long patientId,
            @Param("status") DoseStatus status);

    @Query("""
        SELECT d FROM DoseRecord d
        JOIN FETCH d.medicine m
        JOIN FETCH d.patient p
        JOIN FETCH d.schedule s
        WHERE d.status IN :statuses
          AND m.isActive = true
          AND p.isActive = true
    """)
    List<DoseRecord> findByStatusInWithDetails(@Param("statuses") List<DoseStatus> statuses);
}
