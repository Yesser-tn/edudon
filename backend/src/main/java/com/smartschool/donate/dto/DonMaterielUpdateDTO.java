package com.smartschool.donate.dto;

import java.util.ArrayList;
import java.util.List;

import lombok.Data;

@Data
public class DonMaterielUpdateDTO {
    private Integer quantite;
    private String regionDisponibilite;
    /** NEUF, TRES_BON, BON or USAGE (null keeps the current value). */
    private String etat;
    /** URLs of existing photos to delete. */
    private List<String> removePhotos = new ArrayList<>();
}
