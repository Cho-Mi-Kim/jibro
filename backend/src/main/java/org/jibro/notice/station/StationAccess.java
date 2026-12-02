package org.jibro.notice.station;

import java.time.Instant;

/**
 * A confirmed route, not a straight-line estimate or a notice-wide location claim.
 */
public record StationAccess(String housingName, String address, String stationName, int walkingMeters,
                            int walkingSeconds, String sourceUrl, Instant checkedAt, Instant expiresAt) {
    public StationAccess {
        if (housingName == null || housingName.isBlank() || stationName == null || stationName.isBlank()
                || address == null || sourceUrl == null || walkingMeters <= 0 || walkingMeters >= 1000
                || walkingSeconds <= 0 || checkedAt == null || expiresAt == null || !expiresAt.isAfter(checkedAt))
            throw new IllegalArgumentException("INVALID_STATION_ACCESS");
    }
}
