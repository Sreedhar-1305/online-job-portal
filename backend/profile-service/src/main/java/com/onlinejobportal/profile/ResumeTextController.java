package com.onlinejobportal.profile;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.concurrent.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ResumeTextController {
    private final ProfileController profiles;
    private final String executable;
    private final Semaphore slots = new Semaphore(2);

    ResumeTextController(ProfileController profiles, @Value("${PDFTOTEXT_PATH:}") String path) {
        this.profiles = profiles;
        Path git = Path.of("C:/Program Files/Git/mingw64/bin/pdftotext.exe");
        executable = !path.isBlank() ? path : Files.isExecutable(git) ? git.toString() : "pdftotext";
    }

    @PostMapping(value="/api/me/profile/resume-text", consumes="application/pdf", produces="text/plain;charset=UTF-8")
    ResponseEntity<String> extract(HttpServletRequest request) throws IOException {
        profiles.owner(request, "JOB_SEEKER", true);
        if (!slots.tryAcquire()) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        Path file = null;
        try {
            int limit = 5 * 1024 * 1024;
            byte[] bytes = request.getInputStream().readNBytes(limit+1);
            if (bytes.length > limit) throw new ResponseStatusException(HttpStatus.valueOf(413));
            if (bytes.length < 5 || !new String(bytes,0,5,StandardCharsets.US_ASCII).equals("%PDF-"))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            file = Files.createTempFile("portal-check-", ".pdf");
            Files.write(file, bytes);
            Process process;
            try {
                process = new ProcessBuilder(executable,"-layout","-f","1","-l","20","-enc","UTF-8",file.toString(),"-")
                        .redirectError(ProcessBuilder.Redirect.DISCARD).start();
            } catch (IOException missing) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
            }
            try {
                var result = new FutureTask<>(() -> process.getInputStream().readNBytes(262145));
                Thread.startVirtualThread(result);
                byte[] output = result.get(10, TimeUnit.SECONDS);
                if (output.length > 262144 || !process.waitFor(1,TimeUnit.SECONDS) || process.exitValue()!=0)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
                return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                        .body(new String(output,StandardCharsets.UTF_8));
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
            } catch (ExecutionException | TimeoutException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
            } finally {
                if (process.isAlive()) process.destroyForcibly();
                process.onExit().join();
                process.getInputStream().close();
            }
        } finally {
            slots.release();
            if (file != null) {
                for (int attempt = 0; ; attempt++) {
                    try {
                        Files.deleteIfExists(file);
                        break;
                    } catch (IOException locked) {
                        if (attempt >= 4) {
                            file.toFile().deleteOnExit();
                            throw locked;
                        }
                        java.util.concurrent.locks.LockSupport.parkNanos(50000000L);
                    }
                }
            }
        }
    }
}



