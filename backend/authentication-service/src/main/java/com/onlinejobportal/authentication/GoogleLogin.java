package com.onlinejobportal.authentication;

import java.util.Locale;
import java.util.Set;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth/google")
class GoogleLogin {
    private final Accounts accounts;
    private final String clientId;
    private final NimbusJwtDecoder decoder = NimbusJwtDecoder
            .withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").build();

    GoogleLogin(Accounts accounts, @Value("${GOOGLE_CLIENT_ID:}") String clientId) {
        this.accounts = accounts;
        this.clientId = clientId.strip();
    }

    @GetMapping
    String config() {
        return clientId;
    }

    @PostMapping({"", "/job-seeker"})
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void login(@RequestParam String credential, HttpServletRequest request, HttpServletResponse response) {
        if (clientId.isEmpty()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        Jwt token;
        try {
            token = decoder.decode(credential);
        } catch (JwtException invalid) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        String email = token.getClaimAsString("email");
        String issuer = token.getClaimAsString("iss");
        if (!("https://accounts.google.com".equals(issuer) || "accounts.google.com".equals(issuer))
                || token.getAudience() == null || !token.getAudience().contains(clientId)
                || token.getExpiresAt() == null || token.getSubject() == null
                || !Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified")) || email == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        email = email.toLowerCase(Locale.ROOT);
        // Only use email matching where Google is authoritative for the address.
        if (!email.endsWith("@gmail.com") && !org.springframework.util.StringUtils.hasText(token.getClaimAsString("hd"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var account = accounts.find(email)
                .filter(a -> Set.of("JOB_SEEKER", "EMPLOYER").contains(a.role()))
                .filter(a -> !request.getServletPath().endsWith("/job-seeker") || "JOB_SEEKER".equals(a.role()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(account.email(), null,
                AuthorityUtils.createAuthorityList("ROLE_" + account.role())));
        request.getSession();
        request.changeSessionId();
        new HttpSessionCsrfTokenRepository().saveToken(null, request, response);
        new HttpSessionSecurityContextRepository().saveContext(context, request, response);
    }
}

