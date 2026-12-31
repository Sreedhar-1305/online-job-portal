package com.onlinejobportal.authentication;

import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Repository;

@Repository
class Accounts {
    record Account(String email, String passwordHash, String role) {}

    private final JdbcClient jdbc;
    private final PasswordEncoder passwords;

    Accounts(JdbcClient jdbc, PasswordEncoder passwords) {
        this.jdbc = jdbc;
        this.passwords = passwords;
    }

    Optional<Account> find(String email) {
        return jdbc.sql("select email, password_hash, role from portal_accounts where email = :email")
                .param("email", email)
                .query((row, index) -> new Account(row.getString("email"),
                        row.getString("password_hash"), row.getString("role")))
                .optional();
    }

    void create(String email, String password, String role) {
        jdbc.sql("insert into portal_accounts (email, password_hash, role) values (:email, :hash, :role)")
                .param("email", email)
                .param("hash", passwords.encode(password))
                .param("role", role)
                .update();
    }
}
