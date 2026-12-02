package org.jibro.auth;

import java.util.*;

import org.jibro.global.common.ApiException;
import org.jibro.notice.SupplyRegionNames;

/**
 * Canonical region choices shared with notice filtering; old free text never becomes a filter.
 */
public final class PreferredRegions {
    private PreferredRegions() {
    }

    public static List<String> read(String stored) {
        if (stored == null || stored.isBlank()) return List.of();
        return Arrays.stream(stored.split("[,·/]")).map(String::strip)
                .map(SupplyRegionNames::shortName).filter(Objects::nonNull).distinct().toList();
    }

    static String validate(List<String> regions) {
        if (regions == null || regions.size() > 16 || regions.stream().anyMatch(value -> value == null || SupplyRegionNames.shortName(value) == null))
            throw new ApiException(400, "INVALID_REGION", "목록에 있는 관심 지역을 선택해 주세요.");
        return String.join(",", regions.stream().map(SupplyRegionNames::shortName).distinct().toList());
    }
}
