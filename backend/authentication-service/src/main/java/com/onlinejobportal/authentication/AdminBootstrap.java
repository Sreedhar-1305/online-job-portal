package com.onlinejobportal.authentication;

import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.dao.DuplicateKeyException;

@Configuration
class AdminBootstrap {
    @Bean
    ApplicationRunner provisionAdministrator(Accounts accounts,
            @Value("${portal.admin.email:}") String email,
            @Value("${portal.admin.password:}") String password) {
        return args -> {
            if (email.isBlank() && password.isEmpty()) {
                return;
            }
            String normalizedEmail = email.strip().toLowerCase(Locale.ROOT);
            if (!AuthController.validCredentials(normalizedEmail, password)) {
                throw new IllegalStateException("Invalid administrator bootstrap credentials");
            }
            try {
                accounts.create(normalizedEmail, password, "ADMIN");
            } catch (DuplicateKeyException duplicate) {
                if (accounts.find(normalizedEmail).filter(account -> account.role().equals("ADMIN")).isEmpty()) {
                    throw new IllegalStateException("Administrator email belongs to another role");
                }
            }
        };
    }
}
