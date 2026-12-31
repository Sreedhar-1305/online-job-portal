package com.onlinejobportal.job;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class JobAdmissionController {
    record OpenJob(String title, String status, String compensation) {}
    record Admission(boolean accepted, String title, String compensation) {}

    private final JdbcClient jdbc;
    private final String serviceToken;

    JobAdmissionController(JdbcClient jdbc, @Value("${portal.jobs.service-token}") String serviceToken) {
        this.jdbc = jdbc;
        this.serviceToken = serviceToken;
    }

    @Transactional
    @PostMapping("/internal/jobs/{jobId}/admissions/{submissionId}")
    public Admission admit(@PathVariable String jobId, @PathVariable String submissionId,
            @RequestHeader(value = "X-Portal-Service-Token", defaultValue = "") String token) {
        if (serviceToken.isBlank() || !MessageDigest.isEqual(serviceToken.getBytes(StandardCharsets.UTF_8),
                token.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }

        OpenJob job = jdbc.sql("select title, status, compensation from job_posts where id = :job for update")
                .param("job", jobId).query((row, index) ->
                        new OpenJob(row.getString("title"), row.getString("status"), row.getString("compensation")))
                .optional().orElse(null);
        if (job == null) {
            return new Admission(false, null, null);
        }

        return jdbc.sql("""
                select accepted, job_title, compensation from job_admissions
                where job_id = :job and submission_id = :submission
                """).param("job", jobId).param("submission", submissionId)
                .query((row, index) -> new Admission(row.getBoolean("accepted"), row.getString("job_title"), row.getString("compensation")))
                .optional().orElseGet(() -> {
                    boolean accepted = "PUBLISHED".equals(job.status());
                    jdbc.sql("""
                            insert into job_admissions (job_id, submission_id, accepted, job_title, compensation)
                            values (:job, :submission, :accepted, :title, :compensation)
                            """).param("job", jobId).param("submission", submissionId)
                            .param("accepted", accepted).param("title", job.title()).param("compensation", job.compensation()).update();
                    return new Admission(accepted, job.title(), job.compensation());
                });
    }
}
