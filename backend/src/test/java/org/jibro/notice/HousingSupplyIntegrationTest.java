package org.jibro.notice;

import org.jibro.notice.supply.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;

import org.jibro.collection.LhNoticeClient;
import org.jibro.global.common.ApiException;
import org.jibro.notice.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = {"app.housing-supply.enabled=false", "JIBRO_REMINDER_INITIAL_MS=3600000"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class HousingSupplyIntegrationTest {
    @Autowired
    HousingSupplyRepository supply;
    @Autowired
    NoticeService notices;
    @Autowired
    NoticeRepository repository;
    @Autowired
    JdbcTemplate db;
    @Autowired
    MockMvc mvc;

    private UUID notice() {
        String url = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=" + Math.abs(UUID.randomUUID().getMostSignificantBits()) + "&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026";
        UUID id = notices.insert(LhNoticeClient.sourceKey(url), "주택 공급 검증", "LH", "강원", "영구임대",
                LocalDate.now().minusDays(2), LocalDate.now().plusDays(7), LocalDate.now(),
                new HousingModels.Content("", new HousingModels.Evidence("LH 공식", url, "2026-12-02"), List.of(), List.of(), List.of(), List.of()));
        var n = notices.entity(id);
        n.basicReview = "PASS";
        n.sourceFingerprint = "supply-source";
        repository.flush();
        return id;
    }

    private List<HousingSupply.Unit> units() {
        return List.of(new HousingSupply.Unit("one", "단지", "23형 · 가군", new BigDecimal("23.48"), "2,210,000원", "43,990원", null, null));
    }

    @Test
    void publicProjectionIsBoundToRevisionAndOldWorkerCannotRepublish() throws Exception {
        UUID id = notice();
        supply.discover();
        var job = supply.claim().orElseThrow();
        assertEquals(id, job.id());
        supply.finish(job, units(), "a".repeat(64), Instant.now());
        mvc.perform(get("/api/v1/notices/{id}/housing-supply", id)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andExpect(jsonPath("$.units[0].exclusiveAreaM2").value(23.48))
                .andExpect(jsonPath("$.units[0].monthlyRent").value("43,990원"));
        notices.entity(id).revision++;
        repository.flush();
        assertTrue(supply.publicFor(id).units().isEmpty());
        supply.finish(job, units(), "b".repeat(64), Instant.now());
        assertTrue(supply.publicFor(id).units().isEmpty());
        supply.discover();
        assertEquals("PENDING", supply.publicFor(id).state());
    }

    @Test
    void expiryAndUnpublishedSourcesNeverReturnResults() {
        UUID id = notice();
        supply.discover();
        var job = supply.claim().orElseThrow();
        supply.finish(job, units(), "a".repeat(64), Instant.now().minusSeconds(9 * 3600));
        assertTrue(supply.publicFor(id).units().isEmpty());
        notices.entity(id).basicReview = "HOLD";
        repository.flush();
        assertThrows(ApiException.class, () -> supply.publicFor(id));
    }

    @Test
    void recentlyClosedNoticeCanRetainSupplyWhileOldArchivesAreNotDiscovered() {
        UUID id = notice();
        var n = notices.entity(id);
        n.sourceClosed = true;
        n.endDate = LocalDate.now().minusDays(7);
        repository.flush();
        supply.discover();
        assertEquals(id, supply.claim().orElseThrow().id());
        UUID old = notice();
        notices.entity(old).endDate = LocalDate.now().minusDays(29);
        repository.flush();
        supply.discover();
        assertEquals("UNAVAILABLE", supply.publicFor(old).state());
        assertEquals(0, db.queryForObject("SELECT count(*) FROM notice_housing_supply WHERE notice_id=?", Integer.class, old));
    }

    @Test
    void previouslyEligibleQueueStopsRefreshingAfterDisplayWindow() {
        UUID id = notice();
        supply.discover();
        notices.entity(id).endDate = LocalDate.now().minusDays(29);
        repository.flush();
        assertTrue(supply.claim().isEmpty());
        assertEquals("UNAVAILABLE", supply.publicFor(id).state());
    }

    @Test
    void changedExtractionMakesPreviouslyPublishedPriceUnavailable() {
        UUID id = notice();
        supply.discover();
        var job = supply.claim().orElseThrow();
        supply.finish(job, units(), "a".repeat(64), Instant.now());
        db.update("INSERT INTO notice_extraction(id,notice_id,source_revision,source_fingerprint,status,message) VALUES(?,?,?,?,?,?)",
                UUID.randomUUID(), id, notices.entity(id).revision, "supply-source", "QUEUED", "");
        assertEquals("PENDING", supply.publicFor(id).state());
        assertTrue(supply.publicFor(id).units().isEmpty());
        supply.finish(job, units(), "b".repeat(64), Instant.now());
        assertTrue(supply.publicFor(id).units().isEmpty());
    }

    @Test
    void changedOfficialUrlInvalidatesOldResultAndWorkerBeforeDiscovery() {
        UUID id = notice();
        supply.discover();
        var job = supply.claim().orElseThrow();
        supply.finish(job, units(), "a".repeat(64), Instant.now());
        String next = job.url().replace("mi=1026", "mi=1027");
        db.update("UPDATE notice SET content=jsonb_set(content,'{evidence,url}',to_jsonb(cast(? AS text))) WHERE id=?", next, id);
        assertEquals("PENDING", supply.publicFor(id).state());
        supply.finish(job, units(), "b".repeat(64), Instant.now());
        assertTrue(supply.publicFor(id).units().isEmpty());
        supply.discover();
        assertEquals(next, supply.claim().orElseThrow().url());
    }

    @Test
    void failedInitialCollectionStopsPendingWhileFreshPreviousResultSurvivesFailure() {
        UUID id = notice();
        supply.discover();
        var job = supply.claim().orElseThrow();
        supply.failed(job);
        assertEquals("UNAVAILABLE", supply.publicFor(id).state());
        db.update("UPDATE notice_housing_supply SET next_check_at=now() WHERE notice_id=?", id);
        var next = supply.claim().orElseThrow();
        supply.finish(next, units(), "a".repeat(64), Instant.now());
        db.update("UPDATE notice_housing_supply SET next_check_at=now() WHERE notice_id=?", id);
        supply.failed(supply.claim().orElseThrow());
        assertEquals("AVAILABLE", supply.publicFor(id).state());
    }

    @Test
    void sameExtractionSourceOnlyUpdateInvalidatesPriceWithoutChangingNoticeRevision() {
        UUID id = notice();
        UUID extraction = UUID.randomUUID();
        db.update("INSERT INTO notice_extraction(id,notice_id,source_revision,source_fingerprint,status,message,finished_at) VALUES(?,?,?,?,?,?,now())",
                extraction, id, notices.entity(id).revision, "supply-source", "READY", "");
        supply.discover();
        var job = supply.claim().orElseThrow();
        supply.finish(job, units(), "a".repeat(64), Instant.now());
        assertEquals("AVAILABLE", supply.publicFor(id).state());
        db.update("UPDATE notice_extraction SET sources='[{\"label\":\"changed\"}]'::jsonb WHERE id=?", extraction);
        assertEquals("PENDING", supply.publicFor(id).state());
        supply.finish(job, units(), "b".repeat(64), Instant.now());
        assertTrue(supply.publicFor(id).units().isEmpty());
    }

    @Test
    void closureOnlyCollectionRefreshSuppliesOlderSameRevisionExtractionForByteReverification() {
        UUID id = notice();
        db.update("INSERT INTO notice_extraction(id,notice_id,source_revision,source_fingerprint,status,message,finished_at) VALUES(?,?,?,?,?,?,now())",
                UUID.randomUUID(), id, notices.entity(id).revision, "before-closure", "READY", "");
        supply.discover();
        var job = supply.claim().orElseThrow();
        assertFalse(job.sourcesCurrent());
        assertFalse(job.extractionFingerprint().isEmpty());
        assertEquals("supply-source", job.fingerprint());
    }

    @Test
    void duplicateDiscoveryDoesNotDuplicateJobsAndChangedSourceInvalidatesImmediately() {
        UUID id = notice();
        supply.discover();
        supply.discover();
        var job = supply.claim().orElseThrow();
        assertTrue(supply.claim().isEmpty());
        supply.finish(job, units(), "a".repeat(64), Instant.now());
        notices.entity(id).sourceFingerprint = "different";
        repository.flush();
        assertEquals("PENDING", supply.publicFor(id).state());
        supply.discover();
        assertEquals(id, supply.claim().orElseThrow().id());
    }
}
