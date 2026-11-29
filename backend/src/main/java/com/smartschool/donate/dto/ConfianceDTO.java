package com.smartschool.donate.dto;

import java.time.LocalDateTime;

/**
 * A light track record shown next to a member, instead of ratings.
 * For a donor: handovers they completed and thank-you notes they received.
 * For a family: items they received and thank-you notes they wrote.
 */
public record ConfianceDTO(
    LocalDateTime membreDepuis,
    long remises,
    long remerciements,
    boolean actifRecemment
) {}
