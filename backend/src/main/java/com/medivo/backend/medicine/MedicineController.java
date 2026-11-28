package com.medivo.backend.medicine;

import com.medivo.backend.medicine.dto.CreateMedicineRequest;
import com.medivo.backend.medicine.dto.MedicineResponse;
import com.medivo.backend.medicine.dto.UpdateMedicineRequest;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/medicines")
public class MedicineController {

    private final MedicineService medicineService;
    private final UserRepository userRepository;

    public MedicineController(MedicineService medicineService, UserRepository userRepository) {
        this.medicineService = medicineService;
        this.userRepository = userRepository;
    }

    private User getUser(Authentication authentication) {
        return userRepository.findByPhoneNumber(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<MedicineResponse> create(
            Authentication auth,
            @Valid @RequestBody CreateMedicineRequest request) {
        MedicineResponse response = medicineService.createMedicine(getUser(auth), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<MedicineResponse>> list(Authentication auth) {
        return ResponseEntity.ok(medicineService.listMedicines(getUser(auth)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<MedicineResponse> get(Authentication auth, @PathVariable Long id) {
        return ResponseEntity.ok(medicineService.getMedicine(getUser(auth), id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MedicineResponse> update(
            Authentication auth,
            @PathVariable Long id,
            @Valid @RequestBody UpdateMedicineRequest request) {
        return ResponseEntity.ok(medicineService.updateMedicine(getUser(auth), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivate(Authentication auth, @PathVariable Long id) {
        medicineService.deactivateMedicine(getUser(auth), id);
        return ResponseEntity.noContent().build();
    }
}
