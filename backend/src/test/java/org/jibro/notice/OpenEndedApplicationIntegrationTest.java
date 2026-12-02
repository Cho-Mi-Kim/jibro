package org.jibro.notice;

import static org.jibro.notice.HousingModels.*;
import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class OpenEndedApplicationIntegrationTest {
    @Autowired
    NoticeService notices;
    @Autowired
    NoticeQueryRepository queries;
    @Autowired
    EntityManager entities;
    private final LocalDate day = LocalDate.of(2026, 12, 2);
    private final Instant now = Instant.parse("2026-12-02T03:00:00Z");
    private final String group = "open-ended-" + UUID.randomUUID();
    private final Evidence evidence = new Evidence("공식 접수 안내", "https://apply.lh.or.kr/", "2026-12-01");

    @Test
    void filteringCountingAndPaginationShareTheSameOpenEndedStatusPolicy() {
        UUID open = create("open", day.minusDays(2), null, marker());
        UUID timed = create("timed", day, null, marker());
        notices.entity(timed).applicationStartAt = now.plusSeconds(1);
        UUID unknown = create("선착순 계약", day.minusDays(2), null);
        UUID missingStart = create("missing-start", null, null, marker());
        UUID closed = create("closed", day.minusDays(2), day.minusDays(1), marker());
        UUID sourceClosed = create("source-closed", day.minusDays(2), null, marker());
        notices.entity(sourceClosed).sourceClosed = true;
        UUID serviceClosed = create("service-closed", day.minusDays(2), null, marker());
        notices.entity(serviceClosed).serviceClosed = true;
        UUID cancelled = create("cancelled", day.minusDays(2), null, marker());
        notices.entity(cancelled).lifecycleState = "CANCELLED";
        entities.flush();

        assertStatus("OPEN", Set.of(open), now);
        assertStatus("UPCOMING", Set.of(timed), now);
        assertStatus("UNKNOWN", Set.of(unknown, missingStart), now);
        assertStatus("CLOSED", Set.of(closed, sourceClosed, serviceClosed), now);
        assertStatus("CANCELLED", Set.of(cancelled), now);
        assertStatus("OPEN", Set.of(open, timed), now.plusSeconds(1));
        assertStatus("UPCOMING", Set.of(), now.plusSeconds(1));
        assertEquals(now.plusSeconds(1), notices.view(notices.entity(timed), false, now).applicationTiming().nextChangeAt());
        assertNull(notices.view(notices.entity(open), false, now).applicationTiming().nextChangeAt());

        var ordered = new ArrayList<UUID>();
        for (int page = 0; page < 5; page++) {
            var result = queries.search(List.of(), List.of(), List.of(), group, "active", page, 1, now);
            assertEquals(5, result.totalElements());
            assertEquals(5, result.totalPages());
            ordered.add(result.items().get(0).id());
        }
        assertEquals(List.of(open, timed, closed), ordered.subList(0, 3));
        assertEquals(Set.of(unknown, missingStart), Set.copyOf(ordered.subList(3, 5)));
    }

    @Test
    void sqlAndDetailRecognizeOnlyVerifiedIntakeDescriptions() {
        var schedules = List.of(
                marker(),
                new ScheduleTemplate("start", "신청 접수 시작", day.toString(), evidence, "모집 완료 시 마감 · 선착순"),
                new ScheduleTemplate("session", "접수 회차 · 현장", day.toString(), evidence, "모집 마감 시까지 · 방문 접수"),
                new ScheduleTemplate("no-source", "접수 시작", day.toString(), null, "모집 완료 시 마감"),
                new ScheduleTemplate("other-step", "계약 시작", day.toString(), evidence, "모집 완료 시 마감"),
                new ScheduleTemplate("conditional", "접수 시작", day.toString(), evidence, "일부 세대는 모집 완료 시 마감"),
                new ScheduleTemplate("missing-date", "접수 시작", day.toString(), new Evidence("근거", evidence.url(), null), "모집 완료 시 마감"),
                new ScheduleTemplate("title-only", "선착순 접수", day.toString(), evidence, null));
        var expected = List.of(true, true, false, false, false, false, false, false);
        for (int i = 0; i < schedules.size(); i++) {
            var schedule = schedules.get(i);
            UUID id = create("description-" + i, day.minusDays(1), null, schedule);
            entities.flush();
            var listed = queries.publicItems(List.of(id)).get(0);
            assertEquals(expected.get(i), OpenEndedApplication.confirmed(List.of(schedule)), "Java rule " + i);
            assertEquals(expected.get(i), listed.untilFilled(), "SQL rule " + i);
            assertEquals(expected.get(i) ? "OPEN" : "UNKNOWN", notices.view(notices.entity(id), false, now).status(), "detail " + i);
        }
    }

    @Test
    void regionalAlertsIncludeConfirmedOpenAndUpcomingIntakeButKeepClosuresAndUnknownDatesOut() {
        Instant clock = Instant.now().plusSeconds(60);
        LocalDate today = clock.atZone(ApplicationPeriod.SEOUL).toLocalDate();
        UUID open = create("alert-open", today.minusDays(1), null, marker());
        UUID upcoming = create("alert-upcoming", today.plusDays(1), null,
                new ScheduleTemplate("start", "신청 접수 시작", today.plusDays(1).toString(), evidence, "모집 마감 시까지"));
        UUID dated = create("alert-dated", today.minusDays(1), today.plusDays(1));
        create("alert-unknown", today.minusDays(1), null);
        create("alert-missing-start", null, null, marker());
        create("alert-ended", today.minusDays(2), today.minusDays(1), marker());
        UUID timedClosed = create("alert-timed-closed", today.minusDays(1), null, marker());
        notices.entity(timedClosed).applicationEndAt = clock;
        UUID sourceClosed = create("alert-source-closed", today.minusDays(1), null, marker());
        notices.entity(sourceClosed).sourceClosed = true;
        UUID cancelled = create("alert-cancelled", today.minusDays(1), null, marker());
        notices.entity(cancelled).lifecycleState = "CANCELLED";
        entities.flush();

        var found = queries.regionalPublications(List.of("서울"), clock.minusSeconds(3600), clock).stream()
                .filter(item -> item.title().startsWith(group)).map(NoticeQueryRepository.RegionalPublication::id).collect(Collectors.toSet());
        assertEquals(Set.of(open, upcoming, dated), found);
        assertTrue(queries.regionalPublications(List.of(), clock.minusSeconds(3600), clock).isEmpty());
    }

    private void assertStatus(String status, Set<UUID> expected, Instant clock) {
        var result = queries.search(List.of(), List.of(), List.of(status), group, "active", 0, 20, clock);
        assertEquals(expected.size(), result.totalElements(), status + " count");
        assertEquals(expected, result.items().stream().map(NoticeListSource::id).collect(Collectors.toSet()), status + " items");
        if (Set.of("OPEN", "UPCOMING", "CLOSED", "UNKNOWN").contains(status))
            for (var item : result.items())
                assertEquals(status, notices.view(notices.entity(item.id()), false, clock).status());
    }

    private ScheduleTemplate marker() {
        return new ScheduleTemplate("auto-until-filled", ApplicationTiming.UNTIL_FILLED_SESSION, "", evidence, "모집 완료 시 마감");
    }

    private UUID create(String title, LocalDate start, LocalDate end, ScheduleTemplate... schedules) {
        var content = new Content("상시 접수 검증", evidence, List.of(), List.of(), List.of(), List.of(schedules));
        UUID id = notices.insert(UUID.randomUUID().toString(), group + title, "LH", "서울", "임대", start, end, day.minusDays(10), content);
        notices.samplePublish(id, "PASS");
        return id;
    }
}
