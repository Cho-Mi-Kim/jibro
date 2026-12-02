package org.jibro.collection.supply;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;

import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.extraction.ExtractionModels.Part;
import org.jibro.collection.supply.OfficialHousingSupply.Unit;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class OfficialSingleHousingRentTest {
    private final tools.jackson.databind.ObjectMapper json = JsonMapper.builder().build();
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020963&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=10&mi=1026";

    @Test
    void actualMergedTablesPairEveryBasicPriceWithItsPhysicalTypeAndApplicant() throws Exception {
        var units = units();
        assertEquals(3, units.size());
        var prices = OfficialHousingRent.enrich(units, sources(), "2026-12-02");
        assertEquals(11, prices.size());
        assertTrue(prices.stream().allMatch(p -> p.evidence() != null && p.evidence().label().equals("공고문 6쪽 · 임대조건")
                && p.evidence().url().endsWith("#page=6&sha256=f5a88f267a5931d8423e14d62f35ee6cff02ac19e8bbf2404e05c48542567a19")));
        assertPrice(prices, "21A(빌트인) · 청년(소득 없음)", "12614000", "57810");
        assertPrice(prices, "21A(빌트인) · 청년(소득 있음)", "13356000", "61210");
        assertPrice(prices, "21A(빌트인) · 산업단지근로자", "14840000", "68010");
        assertPrice(prices, "21A(빌트인) · 고령자", "14098000", "64610");
        assertPrice(prices, "21A(빌트인) · 통합공임일반", "14840000", "68010");
        assertPrice(prices, "26A · 청년(소득 없음)", "14654000", "67160");
        assertPrice(prices, "26A · 청년(소득 있음)", "15516000", "71110");
        assertPrice(prices, "26A · 산업단지근로자", "17240000", "79010");
        assertPrice(prices, "26A · 고령자", "16378000", "75060");
        assertPrice(prices, "26A · 통합공임일반", "17240000", "79010");
        assertPrice(prices, "26B(주거약자) · 고령자(주거약자)", "16378000", "75060");
    }

    @Test
    void aliasesAreLimitedToExplicitSameTypeAreaAndApplicantScope() throws Exception {
        var original = units();
        var sources = sources();
        assertScope(original.get(0), "21A(청년,소득無)", "청년(소득 없음)", "12614000", sources);
        assertScope(original.get(0), "21A(청년,소득有)", "청년(소득 있음)", "13356000", sources);
        assertScope(original.get(0), "21A(산단근로자)", "산업단지근로자", "14840000", sources);
        assertScope(original.get(0), "21A(통합일반)", "통합공임일반", "14840000", sources);
        assertScope(original.get(1), "26A(고령자)", "고령자", "16378000", sources);
        assertScope(original.get(2), "26B(고령자-주거취약)", "고령자(주거약자)", "16378000", sources);
        assertMissing(withType(original.get(2), "26B(고령자)"), sources);
        assertMissing(withType(original.get(1), "26A(고령자-주거취약)"), sources);
        assertMissing(withType(original.get(1), "26A(통합기타)"), sources);
        assertMissing(withType(original.get(0), "21A(산단근로자제외)"), sources);
        assertMissing(new Unit("wrong-area", original.get(1).housingName(), original.get(1).housingType(), new BigDecimal("21.83"), null, null, null), sources);
    }

    @Test
    void unrelatedOrMultipleComplexNamesCannotBorrowAnonymousTable() throws Exception {
        var base = units().get(0);
        var sources = sources();
        var wrong = new Unit("other", "다른 행복주택", base.housingType(), base.exclusiveAreaM2(), null, null, null);
        assertMissing(wrong, sources);
        assertTrue(OfficialHousingRent.enrich(List.of(base, wrong), sources, "2026-12-02").stream().allMatch(p -> p.unit().deposit() == null));
        var wrongTitle = sources.stream().map(s -> replace(s, "포항블루밸리", "다른단지")).toList();
        assertMissing(base, wrongTitle);
        var wrongLabel = sources.stream().map(s -> new Source("다른단지입주자모집공고" + (s.label().endsWith(".pdf") ? ".pdf" : ".hwpx"), s.url(), s.sha256(), s.status(), s.message(), s.excerpts(), s.context())).toList();
        assertMissing(base, wrongLabel);
    }

    @Test
    void currencyHeaderOrVariantDisagreementCannotPublishPrices() throws Exception {
        var base = units().get(0);
        var source = new ArrayList<>(sources());
        int pdf = source.get(0).label().endsWith(".pdf") ? 0 : 1;
        source.set(pdf, replace(source.get(pdf), "57,810", "57,811"));
        assertMissing(base, source);
        var wrongUnits = sources().stream().map(s -> replace(s, "임대보증금(천원)", "임대보증금(만원)")).toList();
        assertMissing(base, wrongUnits);
        var wrongAreaHeader = sources().stream().map(s -> replace(s, "전용", "공용")).toList();
        assertMissing(base, wrongAreaHeader);
    }

    @Test
    void maximumConversionAndFullDepositTablesCannotReplaceBasicRent() throws Exception {
        var sources = sources().stream().map(s -> replace(s, "임대조건", "선택조건")).toList();
        assertTrue(OfficialHousingRent.enrich(units(), sources, "2026-12-02").stream().allMatch(p -> p.unit().deposit() == null));
        var missingMainPair = sources().stream().filter(s -> s.label().endsWith(".hwpx")).toList();
        assertTrue(OfficialHousingRent.enrich(units(), missingMainPair, "2026-12-02").stream().allMatch(p -> p.unit().deposit() == null));
    }

    private static void assertPrice(List<OfficialHousingRent.PricedUnit> prices, String type, String deposit, String rent) {
        var unit = prices.stream().map(OfficialHousingRent.PricedUnit::unit).filter(u -> u.housingType().equals(type)).findFirst().orElseThrow(() -> new AssertionError(type));
        assertEquals(deposit, unit.deposit());
        assertEquals(rent, unit.monthlyRent());
    }

    private static void assertScope(Unit original, String type, String group, String deposit, List<Source> sources) {
        var prices = OfficialHousingRent.enrich(List.of(withType(original, type)), sources, "2026-12-02");
        assertEquals(1, prices.size());
        assertEquals(deposit, prices.get(0).unit().deposit());
        assertTrue(prices.get(0).unit().housingType().endsWith(" · " + group));
    }

    private static void assertMissing(Unit original, List<Source> sources) {
        var prices = OfficialHousingRent.enrich(List.of(original), sources, "2026-12-02");
        assertEquals(1, prices.size());
        assertNull(prices.get(0).unit().deposit());
        assertNull(prices.get(0).evidence());
    }

    private static Unit withType(Unit original, String type) {
        return new Unit(original.id(), original.housingName(), type, original.exclusiveAreaM2(), null, null, original.floorPlanFileId());
    }

    private List<Unit> units() throws Exception {
        return OfficialHousingSupply.read(resource("pohang-detail.html"), URL, json).units();
    }

    private List<Source> sources() throws Exception {
        return Arrays.asList(json.readValue(resource("pohang-price-tables.json"), Source[].class));
    }

    private String resource(String name) throws Exception {
        try (var stream = getClass().getResourceAsStream("/housing-supply/" + name)) {
            return new String(Objects.requireNonNull(stream).readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static Source replace(Source source, String before, String after) {
        return new Source(source.label(), source.url(), source.sha256(), source.status(), source.message(), source.excerpts(),
                source.context().stream().map(p -> new Part(p.location(), p.text().replace(before, after))).toList());
    }
}
