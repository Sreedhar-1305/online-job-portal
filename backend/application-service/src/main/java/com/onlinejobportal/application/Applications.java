package com.onlinejobportal.application;

import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Service
class Applications {
    private static final Logger log = LoggerFactory.getLogger(Applications.class);
    private static final String COLUMNS = """
            id, job_id, job_title, compensation, applicant_email, resume_id, status, created_at
            """;
    private static final RowMapper<Application> ROW = (row, index) -> new Application(
            row.getString("id"), row.getString("job_id"), row.getString("job_title"), row.getString("compensation"),
            row.getString("applicant_email"), row.getString("resume_id"), row.getString("status"),
            row.getTimestamp("created_at").toInstant());

    record Application(String id, String jobId, String jobTitle, String compensation, String applicantEmail, String resumeId,
            String status, java.time.Instant createdAt) {}
    record Admission(boolean accepted, String title, String compensation) {}

    private final JdbcClient jdbc;
    private final RestClient jobs;
    private final String serviceToken;

    Applications(JdbcClient jdbc, RestClient.Builder client, @Value("${portal.jobs.url}") String jobsUrl,
            @Value("${portal.jobs.service-token}") String serviceToken) {
        this.jdbc = jdbc;
        this.jobs = client.clone().baseUrl(jobsUrl).build();
        this.serviceToken = serviceToken;
    }

    Application submit(String jobId, String applicant, String resumeId) {
        if (!isUuid(jobId) || !isUuid(resumeId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (serviceToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
        String id = UUID.randomUUID().toString();
        try {
            int inserted = jdbc.sql("""
                    insert into job_applications (id, job_id, applicant_email, resume_id, status)
                    select :id, :job, :applicant, id, 'PENDING' from resumes
                    where id = :resume and owner_email = :applicant
                    """).param("id", id).param("job", jobId).param("applicant", applicant)
                    .param("resume", resumeId).update();
            if (inserted == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Résumé not found");
            }
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already applied to this job");
        }
        resolve(id, jobId);
        return get(id);
    }

    List<Application> forApplicant(String email) {
        return jdbc.sql("select " + COLUMNS + " from job_applications where applicant_email = :owner"
                + " order by created_at desc, id")
                .param("owner", email).query(ROW).list();
    }

    List<Application> forJob(String id) {
        return jdbc.sql("select " + COLUMNS + " from job_applications where job_id = :job"
                + " and status not in ('PENDING', 'JOB_UNAVAILABLE') order by created_at desc, id")
                .param("job", id).query(ROW).list();
    }

    Application get(String id) {
        return jdbc.sql("select " + COLUMNS + " from job_applications where id = :id")
                .param("id", id).query(ROW).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    Application updateStatus(Application application, String status) {
        int updated = jdbc.sql("""
                update job_applications set status = :status where id = :id and status = :previous
                """).param("id", application.id()).param("status", status)
                .param("previous", application.status()).update();
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Application status changed");
        }
        return get(application.id());
    }

    @Scheduled(fixedDelay = 5000)
    void retryPending() {
        if (serviceToken.isBlank()) return;
        List<Application> pending = jdbc.sql("select " + COLUMNS + """
                 from job_applications where status = 'PENDING'
                   and last_checked_at < :cutoff order by last_checked_at limit 10
                """).param("cutoff", java.sql.Timestamp.from(java.time.Instant.now().minusSeconds(5)))
                .query(ROW).list();
        for (Application application : pending) {
            resolve(application.id(), application.jobId());
        }
    }

    private void resolve(String id, String jobId) {
        jdbc.sql("update job_applications set last_checked_at = current_timestamp where id = :id and status = 'PENDING'")
                .param("id", id).update();
        try {
            Admission admission = jobs.post()
                    .uri("/internal/jobs/{jobId}/admissions/{id}", jobId, id)
                    .header("X-Portal-Service-Token", serviceToken).retrieve().body(Admission.class);
            if (admission == null) return;
            jdbc.sql("""
                    update job_applications set status = :status, job_title = :title, compensation = :compensation
                    where id = :id and status = 'PENDING'
                    """).param("status", admission.accepted() ? "SUBMITTED" : "JOB_UNAVAILABLE")
                    .param("compensation", admission.compensation()).param("title", admission.title()).param("id", id).update();
        } catch (RestClientException unavailable) {
            log.warn("Job admission pending for application {} ({})", id, unavailable.getClass().getSimpleName());
        }
    }

    private static boolean isUuid(String value) {
        if (value == null || value.length() != 36) return false;
        try {
            return UUID.fromString(value).toString().equals(value);
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }
}
