package org.jibro.notice;

import static org.jibro.notice.HousingModels.*;
import static org.junit.jupiter.api.Assertions.*;

import java.util.List;

import org.junit.jupiter.api.Test;

class OpenEndedApplicationTest {
    private static final Evidence SOURCE = new Evidence("공고문 12쪽", "https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69520333", "2026-12-02");

    @Test
    void recognizesReviewedOverallStartAndExplicitMarker() {
        assertTrue(confirmed("신청 접수 시작", "모집 완료 시 마감 · 월~목 10:00~16:00", SOURCE));
        assertTrue(confirmed("신청 접수 시작 (10:00)", "모집 마감 시까지 · 월~목 10:00~16:00", SOURCE));
        assertTrue(confirmed(ApplicationTiming.UNTIL_FILLED_SESSION, "평일 방문 10:00~16:00", SOURCE));
    }

    @Test
    void aTitleOrUnverifiedOrUncertainClauseCannotConfirmIntake() {
        assertFalse(confirmed("접수 회차 · 선착순 모집", "방문 접수", SOURCE));
        assertFalse(confirmed("접수 회차 · 2순위", "모집 완료 시 마감 · 방문 접수", SOURCE));
        assertFalse(confirmed("신청 접수 시작 · 2순위", "모집 완료 시 마감", SOURCE));
        assertFalse(confirmed("신청 접수 시작", "모집 완료 시 마감인지 확인 필요", SOURCE));
        assertFalse(confirmed("서류 제출 마감", "모집 완료 시 마감", SOURCE));
        assertFalse(confirmed("신청 접수 시작", "모집 완료 시 마감", null));
        assertFalse(confirmed("신청 접수 시작", "모집 완료 시 마감", new Evidence("미확인", SOURCE.url(), "")));
        assertFalse(OpenEndedApplication.confirmed(null));
    }

    private boolean confirmed(String title, String description, Evidence source) {
        return OpenEndedApplication.confirmed(List.of(new ScheduleTemplate("intake", title, "2026-12-10T10:00", source, description)));
    }
}
