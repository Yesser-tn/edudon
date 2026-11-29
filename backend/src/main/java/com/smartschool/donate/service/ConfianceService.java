package com.smartschool.donate.service;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;

import com.smartschool.donate.dto.ConfianceDTO;
import com.smartschool.donate.model.User;
import com.smartschool.donate.model.enums.StatutDon;
import com.smartschool.donate.repository.DemandeRepository;
import com.smartschool.donate.repository.DonRepository;
import com.smartschool.donate.repository.RemerciementRepository;

/**
 * Track records shown on cards. Lists show the same donor many times, so results are
 * kept for a minute: the figures only move when a handover completes.
 */
@Service
public class ConfianceService {

    private static final long CACHE_MS = 60_000;
    private static final int ACTIVE_DAYS = 7;

    private final DonRepository donRepository;
    private final DemandeRepository demandeRepository;
    private final RemerciementRepository remerciementRepository;

    private record Entry(ConfianceDTO value, long at) {}
    private final Map<String, Entry> cache = new ConcurrentHashMap<>();

    public ConfianceService(DonRepository donRepository, DemandeRepository demandeRepository,
                            RemerciementRepository remerciementRepository) {
        this.donRepository = donRepository;
        this.demandeRepository = demandeRepository;
        this.remerciementRepository = remerciementRepository;
    }

    /** What a family sees about a donor. */
    public ConfianceDTO donateur(User u) {
        return cached("D" + u.getId(), () -> new ConfianceDTO(u.getCreatedAt(),
            donRepository.countByDonateurAndStatut(u, StatutDon.DISTRIBUE),
            remerciementRepository.countByDestinataire(u),
            actif(u)));
    }

    /** What a donor sees about a family. */
    public ConfianceDTO famille(User u) {
        return cached("F" + u.getId(), () -> new ConfianceDTO(u.getCreatedAt(),
            demandeRepository.countArticlesRecus(u),
            remerciementRepository.countByAuteur(u),
            actif(u)));
    }

    private static boolean actif(User u) {
        return u.getLastSeen() != null && u.getLastSeen().isAfter(LocalDateTime.now().minusDays(ACTIVE_DAYS));
    }

    private ConfianceDTO cached(String key, java.util.function.Supplier<ConfianceDTO> compute) {
        long now = System.currentTimeMillis();
        Entry e = cache.get(key);
        if (e != null && now - e.at() < CACHE_MS) return e.value();
        ConfianceDTO v = compute.get();
        if (cache.size() > 5_000) cache.clear();   // bounded: a crude but safe ceiling
        cache.put(key, new Entry(v, now));
        return v;
    }
}
