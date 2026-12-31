package com.onlinejobportal.job;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

@RestController
class JobController {
    private static final int PAGE_SIZE = 20;
    private static final Set<String> TYPES = Set.of("FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP");
    private static final String COLUMNS = "id, title, company, location, employment_type, description, compensation, status";
    private static final RowMapper<Job> JOB = (row, index) -> new Job(
            row.getString("id"), row.getString("title"), row.getString("company"),
            row.getString("location"), row.getString("employment_type"),
            row.getString("description"), row.getString("compensation"), row.getString("status"));

    record Job(String id, String title, String company, String location, String employmentType,
            String description, String compensation, String status) {}
    record JobInput(String title, String location, String employmentType, String description, String compensation) {}
    record JobPage(List<Job> jobs, boolean hasNext) {}
    record Session(String email, String role) {}
    record Company(String name) {}

    private final JdbcClient jdbc;
    private final RestClient auth;
    private final RestClient profiles;

    JobController(JdbcClient jdbc, RestClient.Builder client,
            @Value("${portal.authentication.url}") String authUrl,
            @Value("${portal.profiles.url}") String profilesUrl) {
        this.jdbc = jdbc;
        auth = client.clone().baseUrl(authUrl).build();
        profiles = client.clone().baseUrl(profilesUrl).build();
    }

    @GetMapping("/api/jobs")
    JobPage search(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "") String location,
            @RequestParam(defaultValue = "") String employmentType,
            @RequestParam(defaultValue = "0") int page) {
        if (page < 0 || q.length() > 120 || location.length() > 120
                || (!employmentType.isEmpty() && !TYPES.contains(employmentType))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        List<Job> result = jdbc.sql("select " + COLUMNS + """
                 from job_posts where status = 'PUBLISHED'
                   and (lower(title) like :term escape '!' or lower(company) like :term escape '!'
                        or lower(description) like :term escape '!')
                   and lower(location) like :location escape '!'
                   and (:employmentType = '' or employment_type = :employmentType)
                 order by published_at desc, id
                 limit :limit offset :offset
                """)
                .param("term", contains(q)).param("location", contains(location))
                .param("employmentType", employmentType).param("limit", PAGE_SIZE + 1)
                .param("offset", (long) page * PAGE_SIZE).query(JOB).list();
        return new JobPage(result.stream().limit(PAGE_SIZE).toList(), result.size() > PAGE_SIZE);
    }

    @GetMapping("/api/jobs/{id}")
    Job publishedJob(@PathVariable String id) {
        return jdbc.sql("select " + COLUMNS + " from job_posts where id = :id and status = 'PUBLISHED'")
                .param("id", id).query(JOB).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @GetMapping("/api/employer/jobs")
    List<Job> employerJobs(HttpServletRequest request) {
        String owner = employer(request, false);
        return jdbc.sql("select " + COLUMNS + " from job_posts where owner_email = :owner"
                + " order by created_at desc, id").param("owner", owner).query(JOB).list();
    }

    @GetMapping("/api/employer/jobs/{id}")
    Job employerJob(HttpServletRequest request, @PathVariable String id) {
        return ownedJob(id, employer(request, false));
    }

    @PostMapping("/api/employer/jobs")
    @ResponseStatus(HttpStatus.CREATED)
    Job create(HttpServletRequest request, @RequestBody JobInput body) {
        String owner = employer(request, true);
        JobInput input = validate(body);
        Company company = upstream(profiles.get().uri("/api/employer/company")
                .header(HttpHeaders.COOKIE, request.getHeader(HttpHeaders.COOKIE)), Company.class);
        if (company.name() == null || company.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Save a company profile first");
        }
        String id = UUID.randomUUID().toString();
        jdbc.sql("""
                insert into job_posts (id, owner_email, title, company, location, employment_type,
                                       description, compensation, status)
                values (:id, :owner, :title, :company, :location, :type, :description, :compensation, 'DRAFT')
                """).param("id", id).param("owner", owner).param("title", input.title())
                .param("company", company.name()).param("location", input.location())
                .param("type", input.employmentType()).param("description", input.description())
                .param("compensation", input.compensation()).update();
        return ownedJob(id, owner);
    }

    @PutMapping("/api/employer/jobs/{id}")
    Job edit(HttpServletRequest request, @PathVariable String id, @RequestBody JobInput body) {
        String owner = employer(request, true);
        JobInput input = validate(body);
        int updated = jdbc.sql("""
                update job_posts set title = :title, location = :location,
                    employment_type = :type, description = :description, compensation = :compensation
                where id = :id and owner_email = :owner and status in ('DRAFT', 'PUBLISHED')
                """).param("id", id).param("owner", owner).param("title", input.title())
                .param("location", input.location()).param("type", input.employmentType())
                .param("description", input.description())
                .param("compensation", input.compensation()).update();
        return result(id, owner, updated);
    }

    @PostMapping("/api/employer/jobs/{id}/publish")
    Job publish(HttpServletRequest request, @PathVariable String id) {
        String owner = employer(request, true);
        int updated = jdbc.sql("""
                update job_posts set status = 'PUBLISHED', published_at = current_timestamp
                where id = :id and owner_email = :owner and status = 'DRAFT'
                """).param("id", id).param("owner", owner).update();
        return result(id, owner, updated);
    }

    @PostMapping("/api/employer/jobs/{id}/close")
    Job close(HttpServletRequest request, @PathVariable String id) {
        String owner = employer(request, true);
        int updated = jdbc.sql("""
                update job_posts set status = 'CLOSED'
                where id = :id and owner_email = :owner and status = 'PUBLISHED'
                """).param("id", id).param("owner", owner).update();
        return result(id, owner, updated);
    }

    private Job result(String id, String owner, int updated) {
        Job job = ownedJob(id, owner);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return job;
    }

    private Job ownedJob(String id, String owner) {
        return jdbc.sql("select " + COLUMNS + " from job_posts where id = :id and owner_email = :owner")
                .param("id", id).param("owner", owner).query(JOB).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private String employer(HttpServletRequest request, boolean write) {
        String cookie = request.getHeader(HttpHeaders.COOKIE);
        if (cookie == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        var check = (write ? auth.post() : auth.get()).uri("/api/auth/session")
                .header(HttpHeaders.COOKIE, cookie);
        String csrf = request.getHeader("X-CSRF-TOKEN");
        if (write && csrf != null) {
            check.header("X-CSRF-TOKEN", csrf);
        }
        Session session = upstream(check, Session.class);
        if (!"EMPLOYER".equals(session.role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return session.email();
    }

    private static <T> T upstream(RestClient.RequestHeadersSpec<?> request, Class<T> type) {
        try {
            T body = request.retrieve().body(type);
            if (body != null) return body;
        } catch (RestClientResponseException error) {
            if (error.getStatusCode() == HttpStatus.UNAUTHORIZED || error.getStatusCode() == HttpStatus.FORBIDDEN) {
                throw new ResponseStatusException(error.getStatusCode());
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
    }

    private static JobInput validate(JobInput input) {
        if (input.employmentType() == null || !TYPES.contains(input.employmentType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return new JobInput(required(input.title(), 120), required(input.location(), 120),
                input.employmentType(), required(input.description(), 6000),
                input.compensation() == null || input.compensation().isBlank() ? null : required(input.compensation(), 80));
    }

    private static String required(String value, int max) {
        if (value == null || value.isBlank() || value.strip().length() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return value.strip();
    }

    private static String contains(String value) {
        return "%" + value.strip().toLowerCase(Locale.ROOT)
                .replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    }
}
