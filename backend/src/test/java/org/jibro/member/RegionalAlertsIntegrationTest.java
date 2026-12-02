package org.jibro.member;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.*;
import java.util.*;

import jakarta.persistence.EntityManager;
import org.jibro.auth.AccountService;
import org.jibro.auth.AuthService;
import org.jibro.auth.AccountMail;
import org.jibro.notice.NoticeService;
import org.jibro.notice.SampleData;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = "JIBRO_REMINDER_INITIAL_MS=3600000")
@ActiveProfiles("test")
@Transactional
class RegionalAlertsIntegrationTest {
    @Autowired
    AuthService auth;
    @Autowired
    AccountService accounts;
    @Autowired
    NoticeService notices;
    @Autowired
    AlertService alerts;
    @Autowired
    ReminderRepository deliveries;
    @Autowired
    ReminderDelivery delivery;
    @MockitoBean
    AccountMail mail;
    @Autowired
    JdbcTemplate db;
    @Autowired
    EntityManager entities;

    private UUID user(String... regions) {
        String email = UUID.randomUUID() + "@example.invalid";
        auth.signup("지역 알림 검증", email, "regional-alert-test-password");
        UUID id = UUID.fromString(auth.login(email, "regional-alert-test-password").user().id());
        accounts.updateRegions(id, List.of(regions));
        alerts.configure(id, new AlertService.Settings(true, 3, true));
        return id;
    }

    private UUID notice(String region, boolean publish) {
        var today = LocalDate.now(ZoneId.of("Asia/Seoul"));
        UUID id = notices.insert("LH:test-" + UUID.randomUUID(), "새 지역 공고", "LH", region, "임대",
                today.minusDays(1), today.plusDays(10), today, SampleData.content());
        if (publish) notices.samplePublish(id, "HOLD");
        entities.flush();
        entities.clear();
        return id;
    }

    private List<UUID> ids(UUID user) {
        return alerts.inbox(user).items().stream().map(AlertService.Alert::noticeId).toList();
    }

    @Test
    void regionalEmailUsesExistingVerifiedConsentAndIsDeliveredOnlyOnce() {
        UUID user = user("경기");
        when(mail.mode()).thenReturn("local");
        db.update("UPDATE app_user SET email_verified=true WHERE id=?", user);
        notice("경기", true);
        delivery.dispatch();
        verify(mail, never()).send(anyString(), anyString(), anyString());
        delivery.email(user, true);
        delivery.dispatch();
        delivery.dispatch();
        verify(mail, times(1)).send(anyString(), eq("집으로 · 공고 알림"), contains("관심 지역에 새 공고가 올라왔어요"));
    }

    @Test
    void onlyNewPublicationsAfterBothRegionAndNotificationConsentBecomeAlerts() {
        UUID old = notice("경기도", true);
        UUID pending = notice("경기도", false);
        UUID user = user("경기");
        assertTrue(ids(user).isEmpty());
        notices.samplePublish(pending, "HOLD");
        entities.flush();
        assertEquals(List.of(pending), ids(user));
        assertFalse(ids(user).contains(old));
        alerts.configure(user, new AlertService.Settings(false, 3, true));
        UUID off = notice("경기", true);
        assertTrue(ids(user).isEmpty());
        alerts.configure(user, new AlertService.Settings(true, 3, true));
        assertTrue(ids(user).isEmpty());
        UUID fresh = notice("경기", true);
        assertEquals(List.of(fresh), ids(user));
        assertFalse(ids(user).contains(off));
    }

    @Test
    void matchesAliasesVerifiedMultiRegionsAndNationwideWithoutDuplicateAlerts() {
        UUID a = user("대구", "경북");
        UUID b = user("경기");
        UUID noRegion = user();
        UUID daegu = notice("대구광역시 외", true);
        UUID nationwide = notice("전국", true);
        UUID verified = notice("서울특별시", true);
        db.update("UPDATE notice SET source_fingerprint='current' WHERE id=?", verified);
        db.update("INSERT INTO notice_supply_scope(notice_id,detail_url,source_fingerprint,evidence) VALUES(?,?,'current',?::jsonb)",
                verified, "https://apply.lh.or.kr/", "{\"경상북도\":{},\"대구광역시\":{}}");
        UUID stale = notice("부산광역시", true);
        db.update("UPDATE notice SET source_fingerprint='current' WHERE id=?", stale);
        db.update("INSERT INTO notice_supply_scope(notice_id,detail_url,source_fingerprint,evidence) VALUES(?,?,'old',?::jsonb)",
                stale, "https://apply.lh.or.kr/", "{\"경상북도\":{}}");
        assertEquals(Set.of(daegu, nationwide, verified), new HashSet<>(ids(a)));
        assertEquals(3, ids(a).size());
        assertEquals(List.of(nationwide), ids(b));
        assertTrue(ids(noRegion).isEmpty());
    }

    @Test
    void reimportAndReviewDoNotCreateNewEventsOrLoseReadState() {
        UUID a = user("경기");
        UUID b = user("경기");
        UUID n = notice("경기도", true);
        var first = alerts.inbox(a).items().get(0);
        alerts.read(a, List.of(first.key()));
        db.update("UPDATE notice SET basic_review='HOLD',collected_at=clock_timestamp() WHERE id=?", n);
        assertTrue(ids(a).isEmpty());
        db.update("UPDATE notice SET basic_review='PASS',revision=revision+1,version=version+1 WHERE id=?", n);
        var again = alerts.inbox(a).items();
        assertEquals(1, again.size());
        assertEquals(first.key(), again.get(0).key());
        assertEquals(first.occurredAt(), again.get(0).occurredAt());
        assertTrue(again.get(0).read());
        assertFalse(alerts.inbox(b).items().get(0).read());
        assertFalse(alerts.deliveryAllowed(a, again.get(0)));
        assertTrue(deliveries.claimDelivery(b, first.key(), "email"));
        deliveries.markDelivered(b, first.key(), "email");
        assertFalse(deliveries.claimDelivery(b, first.key(), "email"));
    }

    @Test
    void changingRegionsDoesNotBackfillAndSameSelectionOrLeadDaysKeepsTheBaseline() {
        UUID user = user("경기", "서울");
        UUID n = notice("경기", true);
        UUID other = notice("부산광역시", true);
        accounts.updateRegions(user, List.of("서울", "경기"));
        alerts.configure(user, new AlertService.Settings(true, 7, false));
        assertEquals(List.of(n), ids(user));
        var queued = alerts.inbox(user).items().get(0);
        accounts.updateRegions(user, List.of("부산"));
        assertFalse(alerts.deliveryAllowed(user, queued));
        assertFalse(ids(user).contains(other));
        UUID newest = notice("부산광역시", true);
        assertEquals(List.of(newest), ids(user));
        accounts.updateRegions(user, List.of());
        assertTrue(ids(user).isEmpty());
    }

    @Test
    void closedCancelledExcludedSamplesAndSupersededOriginalsAreNotSent() {
        UUID user = user("경기");
        UUID expired = notice("경기", true);
        UUID cancelled = notice("경기", true);
        UUID closed = notice("경기", true);
        UUID excluded = notice("경기", true);
        UUID sample = notice("경기", true);
        UUID original = notice("경기", true);
        UUID corrected = notice("경기", true);
        db.update("UPDATE notice SET end_date=current_date-1,application_end_at=NULL WHERE id=?", expired);
        db.update("UPDATE notice SET lifecycle_state='CANCELLED' WHERE id=?", cancelled);
        db.update("UPDATE notice SET source_closed=true WHERE id=?", closed);
        db.update("UPDATE notice SET service_excluded=true WHERE id=?", excluded);
        db.update("UPDATE notice SET source_key='local-sample-regional-test' WHERE id=?", sample);
        db.update("INSERT INTO notice_correction VALUES(?,?,1,1,'공식 정정','{}',now())", original, corrected);
        assertEquals(List.of(corrected), ids(user));
    }

    @Test
    void upcomingNoticesAreEligibleButDisabledAndTrialAccountsAreNot() {
        UUID user = user("경기");
        UUID n = notice("경기", true);
        db.update("UPDATE notice SET start_date=current_date+2,application_start_at=NULL WHERE id=?", n);
        assertEquals(List.of(n), ids(user));
        db.update("UPDATE app_user SET trial_expires_at=now()+interval '1 day',password_hash=NULL WHERE id=?", user);
        assertTrue(ids(user).isEmpty());
        db.update("UPDATE app_user SET trial_expires_at=NULL,disabled=true WHERE id=?", user);
        assertTrue(ids(user).isEmpty());
    }
}
