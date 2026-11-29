package com.smartschool.donate.security;

import java.io.IOException;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.smartschool.donate.model.User;
import com.smartschool.donate.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        try {

            String token = authHeader.substring(7);

            String email = jwtService.extractEmail(token);

            var userOptional = userRepository.findByEmail(email);

            if (userOptional.isEmpty()) {
                filterChain.doFilter(request, response);
                return;
            }

            User user = userOptional.get();

            // Blocked or deleted accounts lose access immediately, not when the token expires.
            if (user.isActif() && !user.isDeleted() && jwtService.isTokenValid(token, user)) {

                String roleName = user.getRole() != null
                        ? user.getRole().getNom()
                        : "USER";

                var authorities = List.of(
                    new SimpleGrantedAuthority(roleName)
                );

                var authentication = new UsernamePasswordAuthenticationToken(
                    user,
                    null,
                    authorities
                );

                authentication.setDetails(
                    new org.springframework.security.web.authentication
                            .WebAuthenticationDetailsSource()
                            .buildDetails(request)
                );

                SecurityContextHolder.getContext()
                        .setAuthentication(authentication);
            }

        } catch (Exception e) {

            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}