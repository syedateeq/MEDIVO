package com.medivo.backend.stock;

import com.medivo.backend.medicine.Medicine;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "medicine_stocks",
        indexes = {
                @Index(name = "idx_stock_medicine_id", columnList = "medicine_id")
        }
)
public class MedicineStock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "medicine_id", nullable = false, unique = true)
    private Medicine medicine;

    @Column(name = "current_quantity", nullable = false)
    private Integer currentQuantity = 0;

    @Column(name = "low_stock_threshold")
    private Integer lowStockThreshold = 5;

    @Column(name = "unit", length = 30)
    private String unit = "tablets";

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // --- Getters ---
    public Long getId() { return id; }
    public Medicine getMedicine() { return medicine; }
    public Integer getCurrentQuantity() { return currentQuantity; }
    public Integer getLowStockThreshold() { return lowStockThreshold; }
    public String getUnit() { return unit; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    // --- Setters ---
    public void setMedicine(Medicine medicine) { this.medicine = medicine; }
    public void setCurrentQuantity(Integer currentQuantity) { this.currentQuantity = currentQuantity; }
    public void setLowStockThreshold(Integer lowStockThreshold) { this.lowStockThreshold = lowStockThreshold; }
    public void setUnit(String unit) { this.unit = unit; }
}
