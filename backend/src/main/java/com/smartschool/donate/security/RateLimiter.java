package com.smartschool.donate.security;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

/**
 * Counts actions per key in fixed windows. In memory: enough for a single backend instance
 * (counters restart with it). Keys look like "login-ip:1.2.3.4" or "message:42".
 */
@Component
public class RateLimiter {

    private static final int MAX_KEYS = 50_000;

    private record Window(long endsAt, int count) {}

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    /** Counts one action; false when the limit was already reached. */
    public boolean tryAcquire(String key, int max, Duration window) {
        long now = System.currentTimeMillis();
        if (windows.size() > MAX_KEYS) windows.values().removeIf(w -> w.endsAt <= now);
        boolean[] allowed = new boolean[1];
        windows.compute(key, (k, w) -> {
            if (w == null || w.endsAt <= now) w = new Window(now + window.toMillis(), 0);
            allowed[0] = w.count < max;
            return allowed[0] ? new Window(w.endsAt, w.count + 1) : w;
        });
        return allowed[0];
    }

    /** True when the limit is reached, without counting anything. */
    public boolean isBlocked(String key, int max) {
        Window w = windows.get(key);
        return w != null && w.endsAt > System.currentTimeMillis() && w.count >= max;
    }

    public void check(String key, int max, Duration window) {
        if (!tryAcquire(key, max, window)) throw tooMany();
    }

    public void reset(String key) {
        windows.remove(key);
    }

    public static ResponseStatusException tooMany() {
        return new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
            "Trop de tentatives en peu de temps. Réessayez plus tard.");
    }

    /** The visitor's address (nginx passes it on, see server.forward-headers-strategy). */
    public static String ip() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a
            ? a.getRequest().getRemoteAddr() : "local";
    }
}
