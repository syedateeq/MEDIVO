package com.medivo.backend.stock;

import com.medivo.backend.caregiver.LinkStatus;
import com.medivo.backend.caregiver.PatientCaregiverRepository;
import com.medivo.backend.medicine.Medicine;
import com.medivo.backend.medicine.MedicineRepository;
import com.medivo.backend.notification.NotificationService;
import com.medivo.backend.notification.NotificationType;
import com.medivo.backend.stock.dto.StockResponse;
import com.medivo.backend.stock.dto.UpdateStockRequest;
import com.medivo.backend.user.Role;
import com.medivo.backend.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StockService {

    private final StockRepository stockRepository;
    private final MedicineRepository medicineRepository;
    private final PatientCaregiverRepository linkRepository;
    private final NotificationService notificationService;

    public StockService(StockRepository stockRepository,
                        MedicineRepository medicineRepository,
                        PatientCaregiverRepository linkRepository,
                        NotificationService notificationService) {
        this.stockRepository = stockRepository;
        this.medicineRepository = medicineRepository;
        this.linkRepository = linkRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public StockResponse setStock(User caller, UpdateStockRequest request) {
        Medicine medicine = medicineRepository.findById(request.getMedicineId())
                .orElseThrow(() -> new IllegalArgumentException("Medicine not found"));

        verifyCallerCanManagePatient(caller, medicine.getPatient());

        MedicineStock stock = stockRepository.findByMedicineId(medicine.getId())
                .orElseGet(() -> {
                    MedicineStock s = new MedicineStock();
                    s.setMedicine(medicine);
                    return s;
                });

        stock.setCurrentQuantity(request.getQuantity());
        if (request.getLowStockThreshold() != null) {
            stock.setLowStockThreshold(request.getLowStockThreshold());
        }
        if (request.getUnit() != null && !request.getUnit().isBlank()) {
            stock.setUnit(request.getUnit());
        }

        stock = stockRepository.save(stock);
        return mapToResponse(stock);
    }

    @Transactional(readOnly = true)
    public List<StockResponse> getStocksForPatient(User caller, Long patientId) {
        verifyCallerCanManagePatient(caller, patientId);

        return stockRepository.findByMedicinePatientId(patientId)
                .stream().map(this::mapToResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<StockResponse> getMyStocks(User caller) {
        if (caller.getRole() == Role.PATIENT) {
            return stockRepository.findByMedicinePatientId(caller.getId())
                    .stream().map(this::mapToResponse).toList();
        } else {
            List<Long> patientIds = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .map(link -> link.getPatient().getId())
                    .toList();

            return patientIds.stream()
                    .flatMap(pid -> stockRepository.findByMedicinePatientId(pid).stream())
                    .map(this::mapToResponse)
                    .toList();
        }
    }

    @Transactional(readOnly = true)
    public List<StockResponse> getLowStockAlerts(User caller) {
        if (caller.getRole() == Role.PATIENT) {
            return stockRepository.findByMedicinePatientId(caller.getId())
                    .stream()
                    .filter(s -> s.getCurrentQuantity() <= s.getLowStockThreshold())
                    .map(this::mapToResponse)
                    .toList();
        } else {
            List<Long> patientIds = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .map(link -> link.getPatient().getId())
                    .toList();

            return patientIds.stream()
                    .flatMap(pid -> stockRepository.findByMedicinePatientId(pid).stream())
                    .filter(s -> s.getCurrentQuantity() <= s.getLowStockThreshold())
                    .map(this::mapToResponse)
                    .toList();
        }
    }

    @Transactional
    public void deductStock(Long medicineId, int quantity) {
        stockRepository.findByMedicineId(medicineId).ifPresent(stock -> {
            int newQty = Math.max(0, stock.getCurrentQuantity() - quantity);
            stock.setCurrentQuantity(newQty);
            stockRepository.save(stock);

            if (newQty <= stock.getLowStockThreshold()) {
                Medicine med = stock.getMedicine();
                notificationService.createNotification(
                        med.getPatient(),
                        NotificationType.LOW_STOCK,
                        "Low Stock: " + med.getName(),
                        "Only " + newQty + " " + stock.getUnit() + " remaining for " + med.getName(),
                        med.getId()
                );
            }
        });
    }

    // --- helpers ---

    private void verifyCallerCanManagePatient(User caller, User patient) {
        verifyCallerCanManagePatient(caller, patient.getId());
    }

    private void verifyCallerCanManagePatient(User caller, Long patientId) {
        if (caller.getId().equals(patientId)) {
            return;
        }
        if (caller.getRole() == Role.CAREGIVER) {
            boolean hasActiveLink = linkRepository
                    .findByCaregiverIdAndStatus(caller.getId(), LinkStatus.ACTIVE)
                    .stream()
                    .anyMatch(link -> link.getPatient().getId().equals(patientId));
            if (hasActiveLink) {
                return;
            }
        }
        throw new IllegalArgumentException("You do not have permission to manage stock for this patient");
    }

    private StockResponse mapToResponse(MedicineStock stock) {
        return new StockResponse(
                stock.getId(),
                stock.getMedicine().getId(),
                stock.getMedicine().getName(),
                stock.getCurrentQuantity(),
                stock.getLowStockThreshold(),
                stock.getUnit(),
                stock.getCurrentQuantity() <= stock.getLowStockThreshold(),
                stock.getUpdatedAt()
        );
    }
}
