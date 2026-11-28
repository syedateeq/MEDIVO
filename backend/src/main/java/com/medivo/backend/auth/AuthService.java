package com.medivo.backend.auth;

import com.medivo.backend.auth.dto.AuthResponse;
import com.medivo.backend.auth.dto.LoginRequest;
import com.medivo.backend.auth.dto.RegisterRequest;
import com.medivo.backend.user.User;
import com.medivo.backend.user.UserService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserService userService;
    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final AuthenticationManager authenticationManager;

    public AuthService(
            UserService userService,
            JwtService jwtService,
            CustomUserDetailsService userDetailsService,
            AuthenticationManager authenticationManager) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.authenticationManager = authenticationManager;
    }

    public AuthResponse register(RegisterRequest request) {
        User saved = userService.registerPatientOrCaregiver(request);
        UserDetails userDetails = userDetailsService.loadUserByUsername(saved.getPhoneNumber());
        String token = jwtService.generateToken(userDetails);
        return new AuthResponse(token, saved.getId(), saved.getPhoneNumber(),
                saved.getFullName(), saved.getRole().name());
    }

    public AuthResponse login(LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        request.getPhoneNumber(),
                        request.getPassword()
                )
        );
        User user = userService.getByPhoneNumber(request.getPhoneNumber());
        UserDetails userDetails = userDetailsService.loadUserByUsername(user.getPhoneNumber());
        String token = jwtService.generateToken(userDetails);
        return new AuthResponse(token, user.getId(), user.getPhoneNumber(),
                user.getFullName(), user.getRole().name());
    }
}