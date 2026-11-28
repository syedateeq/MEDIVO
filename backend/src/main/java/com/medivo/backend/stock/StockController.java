package com.medivo.backend.stock;

import com.medivo.backend.stock.dto.StockResponse;
import com.medivo.backend.stock.dto.UpdateStockRequest;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stocks")
public class StockController {

    private final StockService stockService;
    private final UserRepository userRepository;

    public StockController(StockService stockService, UserRepository userRepository) {
        this.stockService = stockService;
        this.userRepository = userRepository;
    }

    private User getUser(Authentication authentication) {
        return userRepository.findByPhoneNumber(authentication.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<StockResponse> setStock(
            Authentication auth,
            @Valid @RequestBody UpdateStockRequest request) {
        return ResponseEntity.ok(stockService.setStock(getUser(auth), request));
    }

    @GetMapping
    public ResponseEntity<List<StockResponse>> getMyStocks(Authentication auth) {
        return ResponseEntity.ok(stockService.getMyStocks(getUser(auth)));
    }

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<List<StockResponse>> getStocksForPatient(
            Authentication auth,
            @PathVariable Long patientId) {
        return ResponseEntity.ok(stockService.getStocksForPatient(getUser(auth), patientId));
    }

    @GetMapping("/low-stock")
    public ResponseEntity<List<StockResponse>> getLowStockAlerts(Authentication auth) {
        return ResponseEntity.ok(stockService.getLowStockAlerts(getUser(auth)));
    }
}
