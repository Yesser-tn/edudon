package com.smartschool.donate.repository;

import com.smartschool.donate.model.Categorie;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CategorieRepository extends JpaRepository<Categorie, Long> {
    java.util.List<Categorie> findAllByOrderByPositionAscIdAsc();
}