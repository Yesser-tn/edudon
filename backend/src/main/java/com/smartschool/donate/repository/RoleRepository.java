package com.smartschool.donate.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.smartschool.donate.model.Role;

public interface RoleRepository extends JpaRepository<Role, Long> {
    Role findByNom(String nom);
}