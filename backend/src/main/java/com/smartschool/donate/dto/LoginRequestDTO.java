package com.smartschool.donate.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

public class LoginRequestDTO {
    @Email(message = "L'email doit être valide")
    private String email;
     @Size(min = 8 , message = "le mot de passe doit contenir au moins 8 caractères")
    private String password;
    public LoginRequestDTO() {}
    public LoginRequestDTO(String email, String password) {
        this.email = email;
        this.password = password;
    }

    public String getEmail() {
        return email;
    }
    public void setEmail(String email) {
        this.email = email;
    }
    public String getPassword() {
        return password;
    }
    public void setPassword(String password) {
        this.password = password;
    }
}
