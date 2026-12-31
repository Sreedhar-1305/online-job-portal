package com.onlinejobportal.authentication;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private static final Set<String> PUBLIC_ROLES = Set.of("JOB_SEEKER", "EMPLOYER");
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    record Session(String email, String role) {}

    private final Accounts accounts;

    AuthController(Accounts accounts) {
        this.accounts = accounts;
    }

    @GetMapping("/csrf")
    CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @RequestMapping(path = "/session", method = {RequestMethod.GET, RequestMethod.POST})
    Session session(Authentication authentication) {
        String role = authentication.getAuthorities().iterator().next().getAuthority();
        return new Session(authentication.getName(), role.substring("ROLE_".length()));
    }

    @PostMapping("/register")
    ResponseEntity<Void> register(@RequestParam String email, @RequestParam String password,
            @RequestParam String role) {
        if (!PUBLIC_ROLES.contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String normalizedEmail = email.strip().toLowerCase(Locale.ROOT);
        if (!validCredentials(normalizedEmail, password)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        try {
            accounts.create(normalizedEmail, password, role);
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    static boolean validCredentials(String email, String password) {
        return email.length() <= 254 && EMAIL.matcher(email).matches()
                && password.length() >= 12 && password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }
}
