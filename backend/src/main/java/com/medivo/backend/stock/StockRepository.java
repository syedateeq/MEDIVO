package com.medivo.backend.stock;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StockRepository extends JpaRepository<MedicineStock, Long> {

    Optional<MedicineStock> findByMedicineId(Long medicineId);

    List<MedicineStock> findByMedicinePatientId(Long patientId);

    List<MedicineStock> findByCurrentQuantityLessThanEqualAndMedicinePatientId(
            Integer threshold, Long patientId);
}
