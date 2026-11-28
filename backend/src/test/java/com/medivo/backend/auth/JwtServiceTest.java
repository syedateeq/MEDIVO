package com.medivo.backend.auth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class JwtServiceTest {

    @Autowired
    private JwtService jwtService;

    private UserDetails testUser() {
        return User.withUsername("9876543210")
                .password("irrelevant")
                .authorities("ROLE_PATIENT")
                .build();
    }

    @Test
    void generateAndExtractUsername() {
        UserDetails user = testUser();
        String token = jwtService.generateToken(user);

        assertNotNull(token);
        assertTrue(token.split("\\.").length == 3, "JWT must have 3 parts");
        assertEquals("9876543210", jwtService.extractUsername(token));
    }

    @Test
    void validTokenPassesValidation() {
        UserDetails user = testUser();
        String token = jwtService.generateToken(user);

        assertTrue(jwtService.isTokenValid(token, user));
    }

    @Test
    void wrongUserFailsValidation() {
        String token = jwtService.generateToken(testUser());

        UserDetails someoneElse = User.withUsername("9999999999")
                .password("irrelevant")
                .authorities("ROLE_PATIENT")
                .build();

        assertFalse(jwtService.isTokenValid(token, someoneElse));
    }

    @Test
    void tamperedTokenFailsValidation() {
        String token = jwtService.generateToken(testUser());
        String tampered = token.substring(0, token.length() - 2) + "xx";

        assertFalse(jwtService.isTokenValid(tampered, testUser()));
    }
}