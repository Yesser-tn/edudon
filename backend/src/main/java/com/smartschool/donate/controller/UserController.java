package com.smartschool.donate.controller;

import java.util.List;
import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.smartschool.donate.dto.ChangePasswordRequestDTO;
import com.smartschool.donate.dto.UserProfileDTO;
import com.smartschool.donate.dto.UserRequestDTO;
import com.smartschool.donate.dto.UserResponseDTO;
import com.smartschool.donate.model.User;
import com.smartschool.donate.security.JwtService;
import com.smartschool.donate.service.UserService;

@RestController
@RequestMapping("/users")
public class UserController {

    private final JwtService jwtService;
    private final UserService userService;

    public UserController(UserService userService, JwtService jwtService) {
        this.userService = userService;
        this.jwtService = jwtService;
    }

    @PostMapping
    public Map<String, String> createUser(@RequestBody UserRequestDTO userDTO) {
        return Map.of("message", "Code de vérification envoyé", "token", userService.createUser(userDTO));
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @GetMapping
    public List<UserResponseDTO> getAllUsers() {
        return userService.getAllUsers();
    }
    
    @PreAuthorize("isAuthenticated()")
    @GetMapping("/recent-activity")
    public List<Map<String, Object>> getRecentActivity() {
        return userService.getRecentActivity();
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping("/{id}")
    public UserResponseDTO getUserById(@PathVariable Long id) {
        return userService.getUserById(id);
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/{id}")
    public UserResponseDTO updateUser(@PathVariable Long id, @RequestBody UserProfileDTO changes) {
        return userService.updateUser(id, changes);
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/{id}/archive")
    public void archiveUser(@PathVariable Long id) {
        userService.archiveUser(id);
    }

    @PreAuthorize("hasAuthority('ADMIN')")
    @DeleteMapping("/{id}")
    public void deleteUser(@PathVariable Long id) {
        userService.deleteUser(id);
    }

    @PreAuthorize("isAuthenticated()")
    @PostMapping("/changer-mot-de-passe")
    public org.springframework.http.ResponseEntity<Void> changePassword(@RequestBody ChangePasswordRequestDTO request) {
        userService.changePassword(request);
        // Every other session ends; this one continues with a new token.
        return org.springframework.http.ResponseEntity.ok()
            .header("X-Session-Token", jwtService.generateToken(userService.getCurrentUser())).build();
    }

    @PreAuthorize("isAuthenticated()")
    @PostMapping("/devenir-donateur")
    public Map<String, String> devenirDonateur() {
        User user = userService.devenirDonateur();
        String token = jwtService.generateToken(user);
        return Map.of("token", token);
    }

    @PreAuthorize("isAuthenticated()")
    @PostMapping("/devenir-beneficiaire")
    public Map<String, String> devenirBeneficiaire() {
        User user = userService.devenirBeneficiaire();
        String token = jwtService.generateToken(user);
        return Map.of("token", token);
    }




    @PreAuthorize("hasAuthority('ADMIN')")
    @PutMapping("/{id}/toggle-actif")
    public UserResponseDTO toggleActif(@PathVariable Long id) {
        return userService.toggleActif(id);
    }

    @PreAuthorize("isAuthenticated()")
    @GetMapping("/me")
    public UserProfileDTO getProfile() {
        return userService.getProfile();
    }

    @PreAuthorize("isAuthenticated()")
    @PutMapping("/langue")
    public void changerLangue(@RequestBody java.util.Map<String, String> body) {
        userService.changerLangue(body.get("langue"));
    }

    @PreAuthorize("isAuthenticated()")
    @PutMapping("/update-profile")
    public org.springframework.http.ResponseEntity<UserProfileDTO> updateProfile(@RequestBody UserProfileDTO dto) {
        UserProfileDTO profile = userService.updateProfile(dto);
        // The session carries the name shown in the menus: renew it so they follow the change.
        return org.springframework.http.ResponseEntity.ok()
            .header("X-Session-Token", jwtService.generateToken(userService.getCurrentUser())).body(profile);
    }
   
   
}
