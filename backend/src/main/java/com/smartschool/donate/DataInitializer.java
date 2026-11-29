package com.smartschool.donate;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.smartschool.donate.model.Role;
import com.smartschool.donate.model.User;
import com.smartschool.donate.repository.RoleRepository;
import com.smartschool.donate.repository.UserRepository;

@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);
    /** Once published in the repository: never accepted as a first password. */
    private static final java.util.Set<String> KNOWN = java.util.Set.of("Admin@1234", "change-me");

    @Value("${ADMIN_EMAIL:admin@edudon.local}")
    private String adminEmail;

    @Value("${ADMIN_PASSWORD:}")
    private String adminPassword;

    @Bean
    CommandLineRunner initData(RoleRepository roleRepository,
                               UserRepository userRepository,
                               PasswordEncoder passwordEncoder) {
        return args -> {

            // roles
            if (roleRepository.findByNom("USER") == null)
                roleRepository.save(new Role("USER"));
            if (roleRepository.findByNom("DONATEUR") == null)
                roleRepository.save(new Role("DONATEUR"));
            if (roleRepository.findByNom("BENEFICIAIRE") == null)
                roleRepository.save(new Role("BENEFICIAIRE"));
            if (roleRepository.findByNom("ADMIN") == null)
                roleRepository.save(new Role("ADMIN"));

            // admin — credentials come from ADMIN_EMAIL / ADMIN_PASSWORD when set
            // Only when there is none: another ADMIN_EMAIL must never add a second one.
            if (!userRepository.existsByRole_Nom("ADMIN")) {
                if (adminPassword.length() < 10 || KNOWN.contains(adminPassword)) {
                    byte[] random = new byte[15];
                    new java.security.SecureRandom().nextBytes(random);
                    adminPassword = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(random) + "7a";
                    log.warn("ADMIN_PASSWORD is missing or too weak. First admin: {} / {} (shown only once: change it after login)",
                        adminEmail, adminPassword);
                }
                Role adminRole = roleRepository.findByNom("ADMIN");
                User admin = new User(
                    "Admin", "System", adminEmail,
                    passwordEncoder.encode(adminPassword),
                    "Tunis", adminRole
                );
                admin.setActif(true);
                admin.setVerified(true);
                userRepository.save(admin);
            }
            // Categories come from Flyway (V3__categories.sql).
        };
    }
}
