package com.medivo.backend.stock.dto;

import java.time.LocalDateTime;

public class StockResponse {

    private Long id;
    private Long medicineId;
    private String medicineName;
    private Integer currentQuantity;
    private Integer lowStockThreshold;
    private String unit;
    private Boolean isLowStock;
    private LocalDateTime updatedAt;

    public StockResponse() {}

    public StockResponse(Long id, Long medicineId, String medicineName,
                         Integer currentQuantity, Integer lowStockThreshold,
                         String unit, Boolean isLowStock, LocalDateTime updatedAt) {
        this.id = id;
        this.medicineId = medicineId;
        this.medicineName = medicineName;
        this.currentQuantity = currentQuantity;
        this.lowStockThreshold = lowStockThreshold;
        this.unit = unit;
        this.isLowStock = isLowStock;
        this.updatedAt = updatedAt;
    }

    public Long getId() { return id; }
    public Long getMedicineId() { return medicineId; }
    public String getMedicineName() { return medicineName; }
    public Integer getCurrentQuantity() { return currentQuantity; }
    public Integer getLowStockThreshold() { return lowStockThreshold; }
    public String getUnit() { return unit; }
    public Boolean getIsLowStock() { return isLowStock; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
