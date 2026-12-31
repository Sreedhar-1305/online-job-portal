package com.onlinejobportal.authentication;

import java.util.Locale;

import jakarta.servlet.DispatcherType;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;

@Configuration
class SecurityConfiguration {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService userDetailsService(Accounts accounts) {
        return email -> accounts.find(email.strip().toLowerCase(Locale.ROOT))
                .map(account -> User.withUsername(account.email())
                        .password(account.passwordHash())
                        .roles(account.role())
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
    }

    @Bean
    @Order(1)
    SecurityFilterChain adminLogin(HttpSecurity http, UserDetailsService users, PasswordEncoder passwords) throws Exception {
        return restrictedLogin(http, users, passwords, "/api/auth/login/admin", "ROLE_ADMIN");
    }

    @Bean
    @Order(2)
    SecurityFilterChain seekerLogin(HttpSecurity http, UserDetailsService users, PasswordEncoder passwords) throws Exception {
        return restrictedLogin(http, users, passwords, "/api/auth/login/job-seeker", "ROLE_JOB_SEEKER");
    }

    private SecurityFilterChain restrictedLogin(HttpSecurity http, UserDetailsService users,
            PasswordEncoder passwords, String path, String authority) throws Exception {
        var provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(passwords);
        return http.securityMatcher(path)
                .authenticationManager(credentials -> {
                    var verified = provider.authenticate(credentials);
                    if (verified.getAuthorities().stream().noneMatch(a -> authority.equals(a.getAuthority()))) {
                        throw new BadCredentialsException("Invalid credentials");
                    }
                    return verified;
                })
                .authorizeHttpRequests(rules -> rules.anyRequest().denyAll())
                .requestCache(cache -> cache.disable())
                .formLogin(login -> login.loginPage("/api/auth/login").loginProcessingUrl(path)
                        .usernameParameter("email")
                        .successHandler((request, response, authentication) -> response.setStatus(204))
                        .failureHandler((request, response, failure) -> response.setStatus(401)))
                .build();
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
            @Value("${server.servlet.session.cookie.secure}") boolean secureCookie) throws Exception {
        String expiredSession = ResponseCookie.from("JOB_PORTAL_SESSION", "")
                .path("/api").secure(secureCookie).httpOnly(true).sameSite("Lax").maxAge(0)
                .build().toString();
        return http
                .authorizeHttpRequests(rules -> rules
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/api/auth/csrf", "/api/auth/register", "/api/auth/login",
                                "/api/auth/google", "/api/auth/google/job-seeker", "/actuator/health").permitAll()
                        .requestMatchers("/api/auth/session").authenticated()
                        .anyRequest().denyAll())
                .requestCache(cache -> cache.disable())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .formLogin(login -> login
                        .loginPage("/api/auth/login")
                        .loginProcessingUrl("/api/auth/login")
                        .usernameParameter("email")
                        .successHandler((request, response, authentication) -> response.setStatus(204))
                        .failureHandler((request, response, failure) -> response.setStatus(401)))
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler((request, response, authentication) -> {
                            response.addHeader(HttpHeaders.SET_COOKIE, expiredSession);
                            response.setStatus(204);
                        }))
                .build();
    }
}


