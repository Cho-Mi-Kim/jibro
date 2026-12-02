package org.jibro.notice.supply;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.jibro.notice.HousingModels.Evidence;

public record HousingSupply(String noticeId, Instant checkedAt, String state, String sourceUrl, List<Unit> units) {
    public record Unit(String id, String housingName, String housingType, BigDecimal exclusiveAreaM2,
                       String deposit, String monthlyRent, String floorPlanUrl, Evidence priceEvidence) {
    }

    public HousingSupply {
        units = List.copyOf(units);
    }
}
