package com.smartschool.donate.dto;

import java.time.LocalDateTime;

/**
 * What one participant of a conversation may see about where the handover could happen.
 * Positions are only present if that person chose to share theirs.
 */
public record MeetingDTO(
    boolean enabled,          // the request is accepted and the handover not finished yet
    Position me,
    Position other,
    String otherName,
    String myRegion,
    String otherRegion,
    String articleRegion,     // where the item is, which may differ from where the donor lives
    Double distanceKm         // straight-line distance, only when both shared a position
) {
    public record Position(double lat, double lng, LocalDateTime updatedAt) {}
}
