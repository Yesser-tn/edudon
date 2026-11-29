package com.smartschool.donate.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;

import com.smartschool.donate.dto.ImpactDTO;
import com.smartschool.donate.model.Don;
import com.smartschool.donate.model.enums.StatutDon;
import com.smartschool.donate.repository.DemandeRepository;
import com.smartschool.donate.repository.DonRepository;
import com.smartschool.donate.repository.UserRepository;

/** Real, anonymous figures for the public welcome page. */
@Service
public class ImpactService {

    /** The page is public: recompute at most once a minute whatever the traffic. */
    private static final long CACHE_MS = 60_000;
    private static final int FEED_SIZE = 6;

    private final DonRepository donRepository;
    private final DemandeRepository demandeRepository;
    private final UserRepository userRepository;

    private volatile ImpactDTO cached;
    private volatile long cachedAt;

    public ImpactService(DonRepository donRepository, DemandeRepository demandeRepository,
                         UserRepository userRepository) {
        this.donRepository = donRepository;
        this.demandeRepository = demandeRepository;
        this.userRepository = userRepository;
    }

    public ImpactDTO getImpact() {
        long now = System.currentTimeMillis();
        ImpactDTO c = cached;
        if (c != null && now - cachedAt < CACHE_MS) {
            return c;
        }
        synchronized (this) {
            if (cached == null || System.currentTimeMillis() - cachedAt >= CACHE_MS) {
                cached = compute();
                cachedAt = System.currentTimeMillis();
            }
            return cached;
        }
    }


    private ImpactDTO compute() {
        LocalDateTime monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay();

        return new ImpactDTO(
            donRepository.countByStatutNot(StatutDon.REJETE),
            donRepository.countByStatutNotAndDateDonAfter(StatutDon.REJETE, monthStart),
            donRepository.countByStatut(StatutDon.DISTRIBUE),
            donRepository.countByStatutAndDateRemiseAfter(StatutDon.DISTRIBUE, monthStart),
            demandeRepository.countFamillesAidees(),
            donRepository.countDistinctDonateursByStatut(StatutDon.DISTRIBUE),
            userRepository.countByDeletedFalseAndRole_NomNot("ADMIN"),
            feed()
        );
    }

    /** Latest offers and handovers, merged newest first. */
    private List<ImpactDTO.Activite> feed() {
        Stream<ImpactDTO.Activite> offers = donRepository
            .findTop8ByStatutAndArchivedFalseOrderByDateDonDesc(StatutDon.DISPONIBLE).stream()
            .filter(ImpactService::visible)
            .filter(d -> !d.isEnPause())
            .map(d -> activite("DON", d, d.getDateDon()));
        Stream<ImpactDTO.Activite> handovers = donRepository
            .findTop8ByStatutAndDateRemiseNotNullOrderByDateRemiseDesc(StatutDon.DISTRIBUE).stream()
            .filter(ImpactService::visible)
            .map(d -> activite("REMISE", d, d.getDateRemise()));

        List<ImpactDTO.Activite> all = new ArrayList<>(Stream.concat(offers, handovers).toList());
        all.sort(Comparator.comparing(ImpactDTO.Activite::date).reversed());
        return all.size() > FEED_SIZE ? all.subList(0, FEED_SIZE) : all;
    }

    private static boolean visible(Don d) {
        return d.getDonateur() != null && !d.getDonateur().isDeleted()
            && d.getSousCategorie() != null;
    }

    private static ImpactDTO.Activite activite(String type, Don d, LocalDateTime date) {
        String categorie = d.getSousCategorie().getCategorie() != null ? d.getSousCategorie().getCategorie().getNom() : null;
        String region = Regions.governorate(d.getRegionDisponibilite())
            .or(() -> Regions.governorate(d.getDonateur().getRegion()))
            .orElse(null);
        return new ImpactDTO.Activite(type, d.getSousCategorie().getNomPublic(), categorie, region, date);
    }
}
