package com.onlinejobportal.application;

import java.io.IOException;
import java.util.List;
import java.util.Set;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ApplicationController {
    private static final Set<String> REVIEW_STATUSES = Set.of("UNDER_REVIEW", "SHORTLISTED", "REJECTED", "HIRED");

    record Session(String email, String role) {}
    record Job(String id) {}
    record Submission(String jobId, String resumeId) {}
    record StatusChange(String status) {}

    private final Applications applications;
    private final ResumeStorage resumes;
    private final RestClient auth;
    private final RestClient jobs;

    ApplicationController(Applications applications, ResumeStorage resumes, RestClient.Builder client,
            @Value("${portal.authentication.url}") String authUrl, @Value("${portal.jobs.url}") String jobsUrl) {
        this.applications = applications;
        this.resumes = resumes;
        auth = client.clone().baseUrl(authUrl).build();
        jobs = client.clone().baseUrl(jobsUrl).build();
    }

    @GetMapping("/api/resumes")
    List<ResumeStorage.Resume> resumes(HttpServletRequest request) {
        return resumes.list(user(request, "JOB_SEEKER", false));
    }

    @PostMapping("/api/resumes")
    @ResponseStatus(HttpStatus.CREATED)
    ResumeStorage.Resume upload(HttpServletRequest request, @RequestParam("file") MultipartFile file) throws IOException {
        return resumes.upload(user(request, "JOB_SEEKER", true), file);
    }

    @GetMapping("/api/resumes/{id}")
    ResponseEntity<FileSystemResource> ownResume(HttpServletRequest request, @PathVariable String id) {
        return resumes.download(id, user(request, "JOB_SEEKER", false));
    }

    @GetMapping("/api/applications")
    List<Applications.Application> history(HttpServletRequest request) {
        return applications.forApplicant(user(request, "JOB_SEEKER", false));
    }

    @PostMapping("/api/applications")
    ResponseEntity<Applications.Application> submit(HttpServletRequest request, @RequestBody Submission submission) {
        String applicant = user(request, "JOB_SEEKER", true);
        var application = applications.submit(submission.jobId(), applicant, submission.resumeId());
        if ("JOB_UNAVAILABLE".equals(application.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This job is no longer open");
        }
        var status = "PENDING".equals(application.status()) ? HttpStatus.ACCEPTED : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(application);
    }

    @GetMapping("/api/employer/applications")
    List<Applications.Application> employerApplications(HttpServletRequest request, @RequestParam String jobId) {
        user(request, "EMPLOYER", false);
        requireJobOwner(request, jobId);
        return applications.forJob(jobId);
    }

    @PatchMapping("/api/employer/applications/{id}")
    Applications.Application review(HttpServletRequest request, @PathVariable String id, @RequestBody StatusChange change) {
        user(request, "EMPLOYER", true);
        var application = reviewable(request, id);
        if (change.status() == null || !REVIEW_STATUSES.contains(change.status())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return applications.updateStatus(application, change.status());
    }

    @GetMapping("/api/employer/applications/{id}/resume")
    ResponseEntity<FileSystemResource> submittedResume(HttpServletRequest request, @PathVariable String id) {
        user(request, "EMPLOYER", false);
        var application = reviewable(request, id);
        return resumes.download(application.resumeId(), application.applicantEmail());
    }

    private Applications.Application reviewable(HttpServletRequest request, String id) {
        var application = applications.get(id);
        requireJobOwner(request, application.jobId());
        if ("PENDING".equals(application.status()) || "JOB_UNAVAILABLE".equals(application.status())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return application;
    }

    private void requireJobOwner(HttpServletRequest request, String jobId) {
        upstream(jobs.get().uri("/api/employer/jobs/{id}", jobId)
                .header(HttpHeaders.COOKIE, request.getHeader(HttpHeaders.COOKIE)), Job.class);
    }

    private String user(HttpServletRequest request, String role, boolean write) {
        String cookie = request.getHeader(HttpHeaders.COOKIE);
        if (cookie == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        var check = (write ? auth.post() : auth.get()).uri("/api/auth/session").header(HttpHeaders.COOKIE, cookie);
        String csrf = request.getHeader("X-CSRF-TOKEN");
        if (write && csrf != null) check.header("X-CSRF-TOKEN", csrf);
        Session session = upstream(check, Session.class);
        if (!role.equals(session.role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return session.email();
    }

    private static <T> T upstream(RestClient.RequestHeadersSpec<?> request, Class<T> type) {
        try {
            T value = request.retrieve().body(type);
            if (value != null) return value;
        } catch (RestClientResponseException error) {
            int status = error.getStatusCode().value();
            if (status == 401 || status == 403 || status == 404) {
                throw new ResponseStatusException(error.getStatusCode());
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
    }
}
