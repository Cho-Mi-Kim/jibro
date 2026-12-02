package org.jibro.collection.supply;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class OfficialHousingSupplyTest {
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021145&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=10&mi=1026";
    private static final String PLAN = "[{\"htyNna\":\"14A(대학생)\",\"cmnAhflSn\":38175343,\"sbdLgoNo\":\"C02456\",\"lsSplInfUplFlDsCdNm\":\"평면도\"}]";
    private final tools.jackson.databind.ObjectMapper json = JsonMapper.builder().build();

    @Test
    void bindsExactHousingTypeAndOfficialAmountsWithoutAssumingTypeNumberIsArea() {
        var result = read(page(block(0, "서울휘경 행복주택", "14A(대학생)", "14.97", "52,200,000", "183,000"), PLAN));
        assertEquals(1, result.units().size());
        var unit = result.units().get(0);
        assertEquals("서울휘경 행복주택", unit.housingName());
        assertEquals("14A(대학생)", unit.housingType());
        assertEquals(new BigDecimal("14.97"), unit.exclusiveAreaM2());
        assertEquals("52200000", unit.deposit());
        assertEquals("183000", unit.monthlyRent());
        assertEquals("38175343", unit.floorPlanFileId());
    }

    @Test
    void missingPricesRemainMissingAndZeroRemainsARealValue() {
        var unit = read(page(block(0, "단지", "14A(대학생)", "14.97", "공고문 확인", "0"), PLAN)).units().get(0);
        assertNull(unit.deposit());
        assertEquals("0", unit.monthlyRent());
        assertNull(read(page(block(0, "단지", "14A(대학생)", "14.97", "-", "183,000원부터"), PLAN)).units().get(0).monthlyRent());
    }

    @Test
    void imagesAreNeverBorrowedFromAnotherApplicantTypeOrAnotherComplex() {
        String blocks = block(0, "A단지", "14A(청년)", "14.97", "1000", "100")
                + block(1, "B단지", "14A(대학생)", "14.97", "2000", "200");
        var units = read(page(blocks, PLAN)).units();
        assertNull(units.get(0).floorPlanFileId());
        assertNull(units.get(1).floorPlanFileId());
        assertNotEquals(units.get(0).id(), units.get(1).id());
    }

    @Test
    void skipsCommentsAndDoesNotExecuteJavascript() {
        String html = page(block(0, "단지", "14A(대학생)", "14.97", "1000", "100"), PLAN)
                .replace("var wrtancFloorplan", "/* var wrtancFloorplan = JSON.parse('invalid'); */\n// var wrtancFloorplan = JSON.parse('also-invalid');\nvar wrtancFloorplan");
        assertEquals("38175343", read(html).units().get(0).floorPlanFileId());
        String executable = html.replace("JSON.parse('[" + PLAN + "]')", "loadPlans()");
        assertNull(read(executable).units().get(0).floorPlanFileId());
    }

    @Test
    void rejectsWrongNoticeAndSupersededCorrection() {
        String html = page(block(0, "단지", "14A(대학생)", "14.97", "1000", "100"), PLAN);
        assertThrows(IllegalArgumentException.class, () -> read(html.replace("value='2015122300021145'", "value='123'")));
        assertThrows(IllegalArgumentException.class, () -> read(html.replace("var currPanId = '';", "var currPanId = '222222';")));
        assertEquals(1, read(html.replace("var currPanId = '';", "var currPanId = '2015122300021145';")).units().size());
    }

    @Test
    void ambiguousMergedRowsAndUnlabelledPricesAreNotGuessed() {
        String html = page(block(0, "단지", "14A(대학생)", "14.97", "1000", "100"), PLAN);
        assertTrue(read(html.replace("<td>14.97</td>", "<td rowspan='2'>14.97</td>")).units().isEmpty());
        var unit = read(html.replace("임대보증금(원)", "임대보증금(천원)")).units().get(0);
        assertNull(unit.deposit());
        assertEquals("100", unit.monthlyRent());
        assertTrue(read(html.replace("14.97</td>", "14.97~16.19</td>")).units().isEmpty());
    }

    @Test
    void duplicatePlanTypesWithDifferentImagesAndNonNumericIdsAreIgnored() {
        String html = page(block(0, "단지", "14A(대학생)", "14.97", "1000", "100"), PLAN);
        assertNull(read(html.replace("38175343", "\"javascript:alert(1)\"")).units().get(0).floorPlanFileId());
        String duplicate = PLAN.substring(0, PLAN.length() - 1) + "," + PLAN.substring(1).replace("38175343", "12345");
        assertNull(read(page(block(0, "단지", "14A(대학생)", "14.97", "1000", "100"), duplicate)).units().get(0).floorPlanFileId());
    }

    @Test
    void unknownPageAndExcessiveSizeCannotReturnSupply() {
        assertThrows(IllegalArgumentException.class, () -> read("<h1>오류 페이지</h1>"));
        assertThrows(IllegalArgumentException.class, () -> read("x".repeat(3 * 1024 * 1024 + 1)));
        assertTrue(read(page("", "[]")).units().isEmpty());
    }

    private OfficialHousingSupply.Result read(String html) {
        return OfficialHousingSupply.read(html, URL, json);
    }

    private static String page(String blocks, String plans) {
        return "<form id='wrtancViewForm'><input name='panId' value='2015122300021145'></form>" + blocks
                + "<script>\nvar currPanId = '';\nvar wrtancFloorplan = JSON.parse('[" + plans + "]');\n</script>";
    }

    private static String block(int index, String name, String type, String area, String deposit, String rent) {
        return "<div id='wrtancSbdTab" + index + "'><h4>" + name + "</h4><table><thead><tr>"
                + "<th>주택형</th><th>전용면적(㎡)</th><th>임대보증금(원)</th><th>월임대료(원)</th>"
                + "</tr></thead><tbody><tr><th>" + type + "</th><td>" + area + "</td><td>" + deposit
                + "</td><td>" + rent + "</td></tr></tbody></table></div>";
    }
}
