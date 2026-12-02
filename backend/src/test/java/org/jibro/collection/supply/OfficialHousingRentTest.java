package org.jibro.collection.supply;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;

import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.supply.OfficialHousingSupply.Unit;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class OfficialHousingRentTest {
    private static final String CHECKED = "2026-12-02";
    private final tools.jackson.databind.ObjectMapper json = JsonMapper.builder().build();

    @Test
    void fullOfficialDetailAndExtractionFollowTheCollectorPath() throws Exception {
        String html;
        try (var stream = getClass().getResourceAsStream("/housing-supply/wonju-detail.html")) {
            html = new String(Objects.requireNonNull(stream).readAllBytes(), StandardCharsets.UTF_8);
        }
        String url = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021011&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026";
        var parsed = OfficialHousingSupply.read(html, url, json);
        assertEquals(5, parsed.units().size());
        var files = org.jibro.collection.extraction.OfficialDetailParser.attachments(html, url).stream()
                .map(org.jibro.collection.extraction.ExtractionModels.Link::url).toList();
        var currentSources = sources().stream().filter(s -> files.contains(s.url())).toList();
        assertEquals(2, currentSources.size());
        var result = OfficialHousingRent.enrich(parsed.units(), currentSources, CHECKED);
        assertEquals(10, result.size());
        assertTrue(result.stream().allMatch(p -> p.unit().deposit() != null && p.unit().monthlyRent() != null));
    }

    @Test
    void actualOfficialTablesAgreeByComplexTypeAndExactExclusiveArea() throws Exception {
        var prices = OfficialHousingRent.enrich(units(), sources(), CHECKED);
        assertEquals(10, prices.size());
        assertTrue(prices.stream().allMatch(p -> p.evidence() != null && p.evidence().label().equals("공고문 2쪽 · 임대조건")));
        assertTrue(prices.stream().allMatch(p -> p.evidence().url().matches("https://apply\\.lh\\.or\\.kr/lhapply/lhFile\\.do\\?fileid=[0-9]+#page=2&sha256=[0-9a-f]{64}")));
        var first = prices.get(0);
        assertEquals("23 · 가군(생계·의료급여수급자 등)", first.unit().housingType());
        assertEquals("2210000", first.unit().deposit());
        assertEquals("43990", first.unit().monthlyRent());
        assertEquals("13597000", prices.get(1).unit().deposit());
        assertEquals("89740", prices.get(1).unit().monthlyRent());
        assertEquals("2509000", prices.get(2).unit().deposit());
        assertEquals("2509000", prices.get(4).unit().deposit());
        assertEquals("26(주거약자) · 가군(생계·의료급여수급자 등)", prices.get(4).unit().housingType());
        assertEquals("108190", prices.get(9).unit().monthlyRent());
        assertEquals(10, prices.stream().map(p -> p.unit().id()).distinct().count());
    }

    @Test
    void conflictingVariantDoesNotPublishEitherPrice() throws Exception {
        var sources = new ArrayList<>(sources());
        var pdf = sources.get(1);
        sources.set(1, replace(pdf, "43,990", "49,990"));
        var result = OfficialHousingRent.enrich(List.of(units().get(0)), sources, CHECKED);
        assertEquals(1, result.size());
        assertNull(result.get(0).unit().deposit());
        assertNull(result.get(0).evidence());
    }

    @Test
    void missingVariantAndUnmatchedAreaStayUnpriced() throws Exception {
        var result = OfficialHousingRent.enrich(units(), List.of(sources().get(0)), CHECKED);
        assertEquals(5, result.size());
        assertTrue(result.stream().allMatch(p -> p.unit().deposit() == null));
        var unrelated = new Unit("other", "원주태장 LH천년나무 5단지", "23", new BigDecimal("23.49"), null, null, null);
        assertNull(OfficialHousingRent.enrich(List.of(unrelated), sources(), CHECKED).get(0).unit().deposit());
    }

    @Test
    void anotherComplexOrIncorrectUnitAndDamagedGridCannotBorrowPrices() throws Exception {
        var unrelated = new Unit("other", "다른지역태장 LH천년나무 5단지", "23", new BigDecimal("23.48"), null, null, null);
        assertNull(OfficialHousingRent.enrich(List.of(unrelated), sources(), CHECKED).get(0).unit().deposit());
        var sources = sources().stream().map(s -> replace(s, "임대보증금(원)", "임대보증금(천원)")).toList();
        assertNull(OfficialHousingRent.enrich(List.of(units().get(0)), sources, CHECKED).get(0).unit().deposit());
        sources = sources().stream().map(s -> replace(s, "cols=10", "cols=11")).toList();
        assertNull(OfficialHousingRent.enrich(List.of(units().get(0)), sources, CHECKED).get(0).unit().deposit());
    }

    @Test
    void unknownSourceStateAndUnverifiedHashCannotPublishPrices() throws Exception {
        var sources = sources().stream().map(s -> new Source(s.label(), s.url(), null, "PENDING", s.message(), s.excerpts(), s.context())).toList();
        assertNull(OfficialHousingRent.enrich(List.of(units().get(0)), sources, CHECKED).get(0).unit().deposit());
    }

    @Test
    void aSingleMissingAmountIsFilledOnlyWhenAllGroupsAgreeWithTheKnownAmount() throws Exception {
        var base = units().get(0);
        var partial = new Unit(base.id(), base.housingName(), base.housingType(), base.exclusiveAreaM2(), null, "43990", base.floorPlanFileId());
        var sameRent = sources().stream().map(s -> replace(s, "89,740", "43,990")).toList();
        var matched = OfficialHousingRent.enrich(List.of(partial), sameRent, CHECKED);
        assertEquals(2, matched.size());
        assertTrue(matched.stream().allMatch(p -> p.unit().deposit() != null && p.unit().monthlyRent().equals("43990")));
        var differentGroups = OfficialHousingRent.enrich(List.of(partial), sources(), CHECKED);
        assertEquals(1, differentGroups.size());
        assertNull(differentGroups.get(0).unit().deposit());
        assertEquals("43990", differentGroups.get(0).unit().monthlyRent());
    }

    private List<Source> sources() throws Exception {
        try (var stream = getClass().getResourceAsStream("/housing-supply/wonju-price-tables.json")) {
            return Arrays.asList(json.readValue(new String(Objects.requireNonNull(stream).readAllBytes(), StandardCharsets.UTF_8), Source[].class));
        }
    }

    private static Source replace(Source source, String before, String after) {
        return new Source(source.label(), source.url(), source.sha256(), source.status(), source.message(), source.excerpts(),
                source.context().stream().map(p -> new org.jibro.collection.extraction.ExtractionModels.Part(p.location(), p.text().replace(before, after))).toList());
    }

    private static List<Unit> units() {
        return List.of(new Unit("1", "원주태장 LH천년나무 5단지", "23", new BigDecimal("23.48"), null, null, "101"),
                new Unit("2", "원주태장8 영구임대", "26", new BigDecimal("26.38"), null, null, "102"),
                new Unit("3", "원주태장8 영구임대", "26(주거약자)", new BigDecimal("26.37"), null, null, "103"),
                new Unit("4", "원주흥업 LH천년나무 2단지", "21", new BigDecimal("21.93"), null, null, "104"),
                new Unit("5", "원주흥업 LH천년나무 2단지", "26", new BigDecimal("26.73"), null, null, "105"));
    }
}
