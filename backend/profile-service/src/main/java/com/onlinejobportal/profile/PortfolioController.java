package com.onlinejobportal.profile;

import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Base64;
import java.util.Map;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/me/profile/portfolio")
class PortfolioController {
    record Portfolio(String education, String experience, String skills, String certifications,
                     String awards, String picture) {}
    private final JdbcClient jdbc;
    private final ProfileController profiles;

    PortfolioController(JdbcClient jdbc, ProfileController profiles) {
        this.jdbc = jdbc;
        this.profiles = profiles;
    }

    @GetMapping
    Portfolio read(HttpServletRequest request) {
        String email = profiles.owner(request, "JOB_SEEKER", false);
        return jdbc.sql("select education, experience, skills, certifications, awards, picture from seeker_portfolios where owner_email = ?")
                .param(email).query(Portfolio.class).optional().orElse(new Portfolio("", "", "", "", "", ""));
    }

    @PutMapping
    Portfolio save(HttpServletRequest request, @RequestBody Portfolio input) {
        String email = profiles.owner(request, "JOB_SEEKER", true);
        var p = new Portfolio(text(input.education()), text(input.experience()), text(input.skills()),
                text(input.certifications()), text(input.awards()), photo(input.picture()));
        var values = Map.of("owner", email, "education", p.education(), "experience", p.experience(),
                "skills", p.skills(), "certifications", p.certifications(), "awards", p.awards(), "picture", p.picture());
        String update = """
                update seeker_portfolios set education=:education, experience=:experience, skills=:skills,
                certifications=:certifications, awards=:awards, picture=:picture where owner_email=:owner
                """;
        if (jdbc.sql(update).params(values).update() == 0) {
            try {
                jdbc.sql("""
                    insert into seeker_portfolios (owner_email, education, experience, skills, certifications, awards, picture)
                    values (:owner, :education, :experience, :skills, :certifications, :awards, :picture)
                    """).params(values).update();
            } catch (DuplicateKeyException concurrentCreate) {
                jdbc.sql(update).params(values).update();
            }
        }
        return p;
    }

    private static String text(String value) {
        if (value == null || value.length() > 2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return value.strip();
    }

    private static String photo(String value) {
        if ("".equals(value)) return "";
        if (value == null || value.length() > 2796230 ||
                !(value.startsWith("data:image/png;base64,") || value.startsWith("data:image/jpeg;base64,")))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        try {
            byte[] bytes = Base64.getDecoder().decode(value.substring(value.indexOf(',') + 1));
            if (bytes.length > 2097152) throw new IOException();
            try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(stream);
                if (!readers.hasNext()) throw new IOException();
                var reader = readers.next();
                try {
                    if (!value.startsWith("data:image/" + reader.getFormatName().toLowerCase(java.util.Locale.ROOT) + ";"))
                        throw new IOException();
                    reader.setInput(stream);
                    int w = reader.getWidth(0), h = reader.getHeight(0);
                    if (w < 1 || h < 1 || w > 4096 || h > 4096 || (long) w*h > 12000000) throw new IOException();
                    var image = reader.read(0);
                    int size = Math.min(w,h), side = Math.min(size, 256);
                    var thumb = new BufferedImage(side, side, BufferedImage.TYPE_INT_RGB);
                    var g = thumb.createGraphics();
                    int x = (w-size)/2, y = (h-size)/2;
                    g.setColor(java.awt.Color.WHITE);
                    g.fillRect(0,0,side,side);
                    g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION,java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                    g.drawImage(image,0,0,side,side,x,y,x+size,y+size,null);
                    g.dispose();
                    var output = new ByteArrayOutputStream();
                    ImageIO.write(thumb,"jpeg",output);
                    return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(output.toByteArray());
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException | IllegalArgumentException badImage) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }
}
