package com.smartschool.donate.dto;

public class VerifyEmailRequestDTO {

    private String email;
    private String code;
    /** Secret given to the browser that signed up. */
    private String token;

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }
}