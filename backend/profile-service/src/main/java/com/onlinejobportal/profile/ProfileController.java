package com.onlinejobportal.profile;

import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ProfileController {
    record Session(String email, String role) {}
    record Profile(String name, String details) {}

    private final JdbcClient jdbc;
    private final RestClient authentication;

    ProfileController(JdbcClient jdbc, RestClient.Builder client,
            @Value("${portal.authentication.url}") String authenticationUrl) {
        this.jdbc = jdbc;
        this.authentication = client.baseUrl(authenticationUrl).build();
    }

    @GetMapping("/api/me/profile")
    Profile jobSeeker(HttpServletRequest request) {
        return read(request, "JOB_SEEKER");
    }

    @PutMapping("/api/me/profile")
    Profile saveJobSeeker(HttpServletRequest request, @RequestBody Profile profile) {
        return save(request, "JOB_SEEKER", profile);
    }

    @GetMapping("/api/employer/company")
    Profile company(HttpServletRequest request) {
        return read(request, "EMPLOYER");
    }

    @PutMapping("/api/employer/company")
    Profile saveCompany(HttpServletRequest request, @RequestBody Profile profile) {
        return save(request, "EMPLOYER", profile);
    }

    private Profile read(HttpServletRequest request, String role) {
        String email = owner(request, role, false);
        return jdbc.sql("select name, details from portal_profiles where owner_email = :owner")
                .param("owner", email)
                .query((row, index) -> new Profile(row.getString("name"), row.getString("details")))
                .optional().orElse(new Profile("", ""));
    }

    private Profile save(HttpServletRequest request, String role, Profile profile) {
        String email = owner(request, role, true);
        String name = profile.name() == null ? "" : profile.name().strip();
        String details = profile.details() == null ? "" : profile.details().strip();
        if (name.isEmpty() || name.length() > 120 || details.length() > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Map<String, String> values = Map.of("owner", email, "name", name, "details", details);
        String update = "update portal_profiles set name = :name, details = :details where owner_email = :owner";
        if (jdbc.sql(update).params(values).update() == 0) {
            try {
                jdbc.sql("insert into portal_profiles (owner_email, name, details) values (:owner, :name, :details)")
                        .params(values).update();
            } catch (DuplicateKeyException concurrentCreate) {
                jdbc.sql(update).params(values).update();
            }
        }
        return new Profile(name, details);
    }

    String owner(HttpServletRequest request, String role, boolean write) {
        String cookie = request.getHeader("Cookie");
        if (cookie == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        var check = (write ? authentication.post() : authentication.get())
                .uri("/api/auth/session").header("Cookie", cookie);
        String csrf = request.getHeader("X-CSRF-TOKEN");
        if (write && csrf != null) {
            check.header("X-CSRF-TOKEN", csrf);
        }
        try {
            Session session = check.retrieve().body(Session.class);
            if (session == null || session.email() == null) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
            }
            if (!role.equals(session.role())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN);
            }
            return session.email();
        } catch (RestClientResponseException error) {
            if (error.getStatusCode().value() == 401 || error.getStatusCode().value() == 403) {
                throw new ResponseStatusException(error.getStatusCode());
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
}

