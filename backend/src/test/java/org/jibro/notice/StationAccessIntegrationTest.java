package org.jibro.notice;

import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import java.util.*;

import org.jibro.notice.station.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = {"app.station-access.enabled=false", "JIBRO_REMINDER_INITIAL_MS=3600000"})
@ActiveProfiles("test")
@Transactional
class StationAccessIntegrationTest {
    @Autowired
    StationAccessRepository stations;
    @Autowired
    NoticeService notices;
    @Autowired
    NoticeRepository repository;
    @Autowired
    JdbcTemplate db;

    private UUID notice() {
        UUID id = notices.insert("LH:station-" + UUID.randomUUID(), "역세권 검증", "LH", "서울", "국민임대",
                LocalDate.now().minusDays(1), LocalDate.now().plusDays(10), LocalDate.now(),
                new HousingModels.Content("", new HousingModels.Evidence("LH 공식", "https://apply.lh.or.kr/detail", "2026-12-01"), List.of(), List.of(), List.of(), List.of()));
        var n = notices.entity(id);
        n.basicReview = "PASS";
        n.sourceFingerprint = "first";
        repository.flush();
        return id;
    }

    @Test
    void DiscoveryFindsCurrentNoticesAndBothListAndDetailShareFreshProofThenHideChangedSource() {
        UUID id = notice();
        stations.discover();
        var job = stations.claim().orElseThrow();
        assertEquals(id, job.id());
        Instant checked = Instant.now();
        var access = new StationAccess("주택", "서울특별시 마포구 성암로 28", "가좌역", 180, 150, job.url(), checked, checked.plusSeconds(82800));
        stations.finish(job, List.of(access), checked, "CONFIRMED");
        assertEquals(List.of(access), notices.notice(id).stationAccess());
        assertEquals(List.of(access), notices.listByIds(List.of(id)).get(0).stationAccess());
        notices.entity(id).sourceFingerprint = "changed";
        repository.flush();
        assertTrue(stations.publicFor(List.of(id), Instant.now()).isEmpty());
        stations.finish(job, List.of(access), checked, "CONFIRMED");
        assertTrue(stations.publicFor(List.of(id), Instant.now()).isEmpty());
    }

    @Test
    void ExpiredResultsAreNotReturnedAndArePurgedEvenAfterRefreshFailure() {
        UUID id = notice();
        stations.discover();
        var job = stations.claim().orElseThrow();
        Instant checked = Instant.now().minusSeconds(24 * 3600);
        var access = new StationAccess("주택", "주소", "역", 999, 600, job.url(), checked, checked.plusSeconds(82800));
        stations.finish(job, List.of(access), checked, "CONFIRMED");
        assertTrue(stations.publicFor(List.of(id), Instant.now()).isEmpty());
        stations.discover();
        assertEquals("[]", db.queryForObject("SELECT results::text FROM notice_station_access WHERE notice_id=?", String.class, id));
    }

    @Test
    void QuotaIsPersistentAndClosedNoticesAreNotClaimed() {
        UUID id = notice();
        notices.entity(id).sourceClosed = true;
        repository.flush();
        stations.discover();
        assertTrue(stations.claim().isEmpty());
        String group = "T" + UUID.randomUUID().toString().substring(0, 8);
        assertTrue(stations.reserve(group, 2));
        assertTrue(stations.reserve(group, 2));
        assertFalse(stations.reserve(group, 2));
        assertEquals(2, db.queryForObject("SELECT requests FROM station_api_usage WHERE api_group=?", Integer.class, group));
    }
}
