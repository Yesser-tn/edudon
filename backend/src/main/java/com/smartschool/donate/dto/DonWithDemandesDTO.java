package com.smartschool.donate.dto;

import java.util.List;

public class DonWithDemandesDTO {
    private DonResponseDTO don;
    private List<DemandeResponseDTO> demandes;
    private int pendingCount;

    public DonResponseDTO getDon() { return don; }
    public void setDon(DonResponseDTO don) { this.don = don; }

    public List<DemandeResponseDTO> getDemandes() { return demandes; }
    public void setDemandes(List<DemandeResponseDTO> demandes) { this.demandes = demandes; }

    public int getPendingCount() { return pendingCount; }
    public void setPendingCount(int pendingCount) { this.pendingCount = pendingCount; }
}
