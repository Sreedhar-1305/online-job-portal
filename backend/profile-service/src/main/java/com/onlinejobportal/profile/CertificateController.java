package com.onlinejobportal.profile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/me/profile/certificates")
class CertificateController {
    private static final byte[] PDF_HEADER = "%PDF-".getBytes(StandardCharsets.US_ASCII);
    private static final long MAX_BYTES = 5 * 1024 * 1024;

    record Certificate(String id, String fileName, java.time.Instant uploadedAt) {}

    private final ProfileController profiles;
    private final JdbcClient jdbc;
    private final Path directory;

    CertificateController(ProfileController profiles, JdbcClient jdbc, @Value("${portal.certificates.directory}") Path directory) {
        this.profiles = profiles;
        this.jdbc = jdbc;
        this.directory = directory.toAbsolutePath().normalize();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    Certificate upload(HttpServletRequest request, @RequestParam("file") MultipartFile file) throws IOException {
        String email = profiles.owner(request, "JOB_SEEKER", true);
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        }
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1).strip();
        if (name.length() <= 4 || name.length() > 200 || !MediaType.APPLICATION_PDF_VALUE.equalsIgnoreCase(file.getContentType())
                || name.contains("\"") || name.contains(":") || !name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")
                || name.chars().anyMatch(Character::isISOControl)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Upload a PDF");
        }
        try (var content = file.getInputStream()) {
            byte[] bytes = content.readNBytes((int) MAX_BYTES + 1);
            if (bytes.length > MAX_BYTES) {
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
            }
            if (bytes.length < 16 || !new String(bytes, Math.max(0, bytes.length - 1024),
                    Math.min(1024, bytes.length), StandardCharsets.US_ASCII).stripTrailing().endsWith("%%EOF")
                    || !Arrays.equals(PDF_HEADER, 0, PDF_HEADER.length,
                    bytes, 0, PDF_HEADER.length)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Upload a PDF");
            }
            String id = UUID.randomUUID().toString();
            Path stored = file(id);
            Files.createDirectories(directory);
            Files.write(stored, bytes, java.nio.file.StandardOpenOption.CREATE_NEW);
            try {
                jdbc.sql("insert into seeker_certificates (id, owner_email, file_name) values (:id, :email, :name)")
                        .param("id", id).param("email", email).param("name", name).update();
            } catch (RuntimeException failure) {
                try {
                    Files.deleteIfExists(stored);
                } catch (IOException cleanupFailure) {
                    failure.addSuppressed(cleanupFailure);
                }
                throw failure;
            }
            return certificate(id, email);
        }
    }

    @GetMapping
    List<Certificate> list(HttpServletRequest request) {
        String email = profiles.owner(request, "JOB_SEEKER", false);
        return jdbc.sql("select id, file_name, uploaded_at from seeker_certificates where owner_email = :email"
                + " order by uploaded_at desc, id").param("email", email)
                .query((row, index) -> new Certificate(row.getString("id"), row.getString("file_name"),
                        row.getTimestamp("uploaded_at").toInstant())).list();
    }

    @GetMapping("/{id}")
    ResponseEntity<FileSystemResource> download(@PathVariable UUID id, HttpServletRequest request) {
        String owner = profiles.owner(request, "JOB_SEEKER", false);
        Certificate certificate = certificate(id.toString(), owner);
        Path stored = file(certificate.id());
        if (!Files.isRegularFile(stored)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(certificate.fileName(), StandardCharsets.UTF_8).build().toString())
                .body(new FileSystemResource(stored));
    }

    private Certificate certificate(String id, String owner) {
        return jdbc.sql("select id, file_name, uploaded_at from seeker_certificates where id = :id and owner_email = :owner")
                .param("id", id).param("owner", owner)
                .query((row, index) -> new Certificate(row.getString("id"), row.getString("file_name"),
                        row.getTimestamp("uploaded_at").toInstant())).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Path file(String id) {
        return directory.resolve(id + ".pdf");
    }
}
