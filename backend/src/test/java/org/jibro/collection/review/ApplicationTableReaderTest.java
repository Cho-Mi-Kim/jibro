package org.jibro.collection.review;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.List;

import org.jibro.collection.extraction.ExtractionModels.*;
import org.junit.jupiter.api.Test;

class ApplicationTableReaderTest {
    private static final String URL = "https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69469343";
    private static final LocalDate CHECKED = LocalDate.of(2026, 12, 1);

    @Test
    void anUndatedProcessDiagramDoesNotCreateMissingApplicationDates() {
        String diagram = table(1, 5, 5,
                cell(1, 1, 1, 2, "입주 희망자") + cell(1, 1, 2, 2, "⇨") + cell(1, 1, 3, 1, "신청접수")
                        + cell(1, 1, 4, 2, "⇨") + cell(1, 1, 5, 1, "입주대상자 선정")
                        + cell(1, 2, 3, 1, "주민등록지 행정복지센터\n(주민센터)") + cell(1, 2, 5, 1, "지자체")
                        + cell(1, 3, 1, 1, "") + cell(1, 3, 2, 1, "") + cell(1, 3, 3, 1, "") + cell(1, 3, 4, 1, "")
                        + cell(1, 3, 5, 1, "⇩") + cell(1, 4, 1, 2, "잔금 납부 및 입주") + cell(1, 4, 2, 1, "⇦")
                        + cell(1, 4, 3, 1, "임대차계약") + cell(1, 4, 4, 1, "⇦") + cell(1, 4, 5, 1, "공급주택 확보")
                        + cell(1, 5, 2, 1, "") + cell(1, 5, 4, 1, "")
                        + cell(1, 5, 3, 1, "LH↔입주대상자") + cell(1, 5, 5, 1, "LH"));
        for (String format : List.of("HWPX", "PDF")) {
            var input = source((diagram + rankedTable("2026.12.23.(수)")).replace("HWPX", format));
            var result = AutomaticScheduleCompiler.compileScoped(List.of(input), CHECKED);
            assertTrue(result.complete(), result.issues().toString());
            assertEquals(LocalDate.of(2026, 12, 21), result.startDate());
            assertEquals(LocalDate.of(2026, 12, 23), result.endDate());
            assertTrue(result.schedules().stream().anyMatch(s -> s.title().contains("2순위") && s.date().equals("2026-12-23")));
            assertTrue(result.schedules().stream().allMatch(s -> !s.date().contains("T")), "No opening time is stated for either rank");
            assertTrue(result.schedules().stream().anyMatch(s -> s.evidence().label().contains("표 2 행 3 열 2")));
        }
    }

    @Test
    void undatedOrConflictingRankDatesRemainUnresolved() {
        var absent = AutomaticScheduleCompiler.compileScoped(List.of(source(rankedTable("추후 안내"))), CHECKED);
        assertFalse(absent.complete());
        assertTrue(absent.issues().stream().anyMatch(i -> i.startsWith("SCHEDULE_SCOPED_PERIOD_MISSING")));
        var disagreement = AutomaticScheduleCompiler.compileScoped(List.of(source(rankedTable("2026.12.23.(수)")),
                source(rankedTable("2026.12.24.(목)"))), CHECKED);
        assertFalse(disagreement.complete());
        assertTrue(disagreement.issues().stream().anyMatch(i -> i.startsWith("SCHEDULE_CONFLICT")));
    }

    @Test
    void anExplicitWeekendAndHolidayExclusionSurvivesInTheScopedSchedule() {
        String table = table(1, 2, 3, cell(1, 1, 1, 1, "순위") + cell(1, 1, 2, 1, "접수기간")
                + cell(1, 1, 3, 1, "신청장소") + cell(1, 2, 1, 1, "1, 2순위")
                + cell(1, 2, 2, 1, "2026.12.07(월) ~ 2026.12.11.(금)\n(토·일요일 및 법정공휴일 제외)")
                + cell(1, 2, 3, 1, "주민등록지 행정복지센터"));
        var result = AutomaticScheduleCompiler.compileScoped(List.of(source(table)), CHECKED);
        assertTrue(result.complete(), result.issues().toString());
        assertEquals(LocalDate.of(2026, 12, 7), result.startDate());
        assertEquals(LocalDate.of(2026, 12, 11), result.endDate());
        assertTrue(result.schedules().stream().anyMatch(s -> s.title().contains("토·일요일 및 법정공휴일 제외")));
        assertFalse(AutomaticScheduleCompiler.compileScoped(List.of(source(table.replace("법정공휴일 제외", "기관 사정에 따라 변경"))), CHECKED).complete());
    }

    @Test
    void locationRowsBelongToTheDateAboveButCannotStandInForAMissingDate() {
        String table = table(1, 3, 3, cell(1, 1, 1, 1, "신청자격") + cell(1, 1, 2, 1, "신청접수")
                + cell(1, 1, 3, 1, "당첨자 발표") + cell(1, 2, 1, 2, "당해 사업지구 철거민·세입자")
                + cell(1, 2, 2, 1, "2026.12.01.(화)~12.03.(목)\n10:00~16:00\n(12:00~13:00 제외)")
                + cell(1, 2, 3, 1, "2027.01.13.(수)\n17:00 이후")
                + cell(1, 3, 2, 1, "현장접수") + cell(1, 3, 3, 1, "* LH 청약플러스\n(apply.lh.or.kr)"));
        var result = AutomaticScheduleCompiler.compileScoped(List.of(source(table)), CHECKED);
        assertTrue(result.complete(), result.issues().toString());
        assertTrue(result.reviewIssues().isEmpty(), result.reviewIssues().toString());
        assertTrue(result.schedules().stream().anyMatch(s -> s.title().contains("현장") && s.title().contains("12:00~13:00 제외")));
        assertTrue(result.schedules().stream().anyMatch(s -> s.date().equals("2027-01-13T17:00")));
        assertFalse(AutomaticScheduleCompiler.compileScoped(List.of(source(table.replace("2026.12.01.(화)~12.03.(목)\n10:00~16:00\n(12:00~13:00 제외)", "확인 필요"))), CHECKED).complete());
        assertFalse(AutomaticScheduleCompiler.compileScoped(List.of(source(table.replace("현장접수", "현장 : 2026.12.04.(금) 변경"))), CHECKED).complete());
    }

    @Test
    void internetBoundaryHoursAndExplicitVisitLunchAreKeptSeparate() {
        String table = table(1, 5, 1, cell(1, 1, 1, 1, "신청접수")
                + cell(1, 2, 1, 1, "[인터넷 접수]\n2026.12.07.(월) 10시 ~ 12.11.(금) 17시\n※ 신청기간 내 24시간 인터넷 신청 가능 (단, 시작일과 마감일 제외)")
                + cell(1, 3, 1, 1, "온라인 : LH청약플러스(apply.lh.or.kr)")
                + cell(1, 4, 1, 1, "[현장접수]\n2026.12.07.(월) 10시 ~ 12.11.(금) 17시\n (※점심시간:12~13시 제외)")
                + cell(1, 5, 1, 1, "현장 : 충북혁신도시 천년나무1단지 주거행복지원센터 2층 고객상담실\n(충북 음성군 맹동면 이수로 31)"));
        var result = AutomaticScheduleCompiler.compileScoped(List.of(source(table)), CHECKED);
        assertTrue(result.complete(), result.issues().toString());
        assertTrue(result.schedules().stream().anyMatch(s -> s.title().contains("인터넷") && s.date().equals("2026-12-07T10:00")));
        assertTrue(result.schedules().stream().anyMatch(s -> s.title().contains("현장") && s.title().contains("점심 12:00~13:00 제외") && s.date().equals("2026-12-11T17:00")));
    }

    private static String rankedTable(String secondDay) {
        return table(2, 3, 3, cell(2, 1, 1, 1, "순위") + cell(2, 1, 2, 1, "접수기간") + cell(2, 1, 3, 1, "신청장소")
                + cell(2, 2, 1, 1, "1순위") + cell(2, 2, 2, 1, "2026.12.21(월)~12.22(화)")
                + cell(2, 2, 3, 2, "주민등록지 행정복지센터\n(주민센터)") + cell(2, 3, 1, 1, "2순위") + cell(2, 3, 2, 1, secondDay));
    }

    private static String table(int id, int rows, int columns, String content) {
        return "⟦HWPX:TABLE id=" + id + " rows=" + rows + " cols=" + columns + "⟧\n" + content + "⟦HWPX:/TABLE⟧\n";
    }

    private static String cell(int table, int row, int column, int rowSpan, String content) {
        return "⟦HWPX:CELL table=" + table + " row=" + row + " col=" + column + " rowspan=" + rowSpan + " colspan=1⟧\n"
                + content + "\n⟦HWPX:/CELL⟧\n";
    }

    private static Source source(String text) {
        return new Source(text.contains("⟦PDF:") ? "공식 공고.pdf" : "공식 공고.hwpx", URL, "a".repeat(64), "EXTRACTED", "", List.of(), List.of(new Part("공고문 6쪽", text)));
    }
}
