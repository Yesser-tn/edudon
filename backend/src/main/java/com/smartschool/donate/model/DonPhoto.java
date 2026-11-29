package com.smartschool.donate.model;

import jakarta.persistence.*;

/** One photo of a don. The first one (position 0) is the cover. */
@Entity
@Table(name = "don_photos")
public class DonPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String url;

    private int position;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "don_id")
    private Don don;

    public DonPhoto() {}

    public DonPhoto(Don don, String url, int position) {
        this.don = don;
        this.url = url;
        this.position = position;
    }

    public Long getId() { return id; }
    public String getUrl() { return url; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public Don getDon() { return don; }
}
