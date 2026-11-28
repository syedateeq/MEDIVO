package com.medivo.backend.user;

import com.medivo.backend.auth.dto.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class UserServiceTest {

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Test
    void registerCreatesUserWithHashedPassword() {
        RegisterRequest req = new RegisterRequest();
        req.setPhoneNumber("9777777777");
        req.setPassword("secret123");
        req.setFullName("Test Patient");
        req.setRole(Role.PATIENT);
        req.setPreferredLanguage("hi");

        User saved = userService.registerPatientOrCaregiver(req);

        assertNotNull(saved.getId());
        assertEquals("9777777777", saved.getPhoneNumber());
        assertNotEquals("secret123", saved.getPasswordHash());
        assertTrue(saved.getPasswordHash().startsWith("$2"));
        assertEquals(Role.PATIENT, saved.getRole());
        assertEquals("hi", saved.getPreferredLanguage());
    }
}