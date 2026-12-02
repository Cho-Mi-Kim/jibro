package org.jibro.collection.supply;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;

import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.supply.OfficialHousingSupply.Unit;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class OfficialHappyHousingRentTest {
    private final tools.jackson.databind.ObjectMapper json = JsonMapper.builder().build();
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021149&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=10&mi=1026";

    @Test
    void actualHappyHousingRowsUseBasicPricesAndSplitOnlyExplicitCombinedTypes() throws Exception {
        var original = units();
        assertEquals(4, original.size());
        assertEquals("26B", original.get(3).floorPlanType());
        var prices = OfficialHousingRent.enrich(original, sources(), "2026-12-02");
        assertEquals(13, prices.size());
        assertTrue(prices.stream().allMatch(p -> p.evidence() != null && p.evidence().label().equals("공고문 5쪽 · 임대조건")));
        assertTrue(prices.stream().noneMatch(p -> p.unit().housingType().startsWith("14B")));
        assertPrice(prices, "A-1", "14A · 대학생 · 청년(소득 없음)", "23460000", "103610");
        assertPrice(prices, "A-1", "14A · 청년(소득 있음)", "24840000", "109710");
        assertPrice(prices, "A-1", "26D · 주거급여수급자", "36600000", "161650");
        assertPrice(prices, "A-2", "14 · 대학생 · 청년(소득 없음)", "23120000", "102110");
        assertPrice(prices, "A-2", "26C · 청년(소득 있음)", "44640000", "197160");
        var b = prices.stream().filter(p -> p.unit().housingType().startsWith("26B ·")).toList();
        var c = prices.stream().filter(p -> p.unit().housingType().startsWith("26C ·")).toList();
        assertTrue(b.stream().allMatch(p -> p.unit().exclusiveAreaM2().compareTo(new BigDecimal("26.70")) == 0 && p.unit().floorPlanFileId().equals("51125982")));
        assertTrue(c.stream().allMatch(p -> p.unit().exclusiveAreaM2().compareTo(new BigDecimal("26.71")) == 0 && p.unit().floorPlanFileId() == null));
    }

    @Test
    void htmlApplicantScopeDoesNotReceiveOtherApplicantsPrices() throws Exception {
        var base = units().get(1);
        var scoped = new Unit(base.id(), base.housingName(), "26D(주거급여수급자)", base.exclusiveAreaM2(), null, null, base.floorPlanFileId());
        var prices = OfficialHousingRent.enrich(List.of(scoped), sources(), "2026-12-02");
        assertEquals(1, prices.size());
        assertEquals("36600000", prices.get(0).unit().deposit());
        assertEquals("26D · 주거급여수급자", prices.get(0).unit().housingType());
        scoped = new Unit(base.id(), base.housingName(), "26D(청년,소득有)", base.exclusiveAreaM2(), null, null, null);
        prices = OfficialHousingRent.enrich(List.of(scoped), sources(), "2026-12-02");
        assertEquals(1, prices.size());
        assertEquals("43920000", prices.get(0).unit().deposit());
    }

    @Test
    void protectedApplicantScopeAndUnprovenComplexAliasAreNotGuessed() throws Exception {
        var base = units().get(1);
        var special = new Unit(base.id(), base.housingName(), "26D(고령자,주거약자)", base.exclusiveAreaM2(), null, null, null);
        assertNull(OfficialHousingRent.enrich(List.of(special), sources(), "2026-12-02").get(0).unit().deposit());
        var unbound = sources().stream().map(s -> replace(s, "A-1BL", "A-9BL")).toList();
        assertNull(OfficialHousingRent.enrich(List.of(base), unbound, "2026-12-02").get(0).unit().deposit());
    }

    @Test
    void mismatchingVariantsAndWrongCurrencyUnitsCannotPublishPrices() throws Exception {
        var source = new ArrayList<>(sources());
        int pdf = source.get(0).label().endsWith(".pdf") ? 0 : 1;
        source.set(pdf, replace(source.get(pdf), "183,200", "193,200"));
        assertNull(OfficialHousingRent.enrich(List.of(units().get(1)), source, "2026-12-02").get(0).unit().deposit());
        var wrongUnits = sources().stream().map(s -> replace(s, "임대보증금(천원)", "임대보증금(만원)")).toList();
        assertNull(OfficialHousingRent.enrich(List.of(units().get(1)), wrongUnits, "2026-12-02").get(0).unit().deposit());
    }

    private static void assertPrice(List<OfficialHousingRent.PricedUnit> prices, String complex, String type, String deposit, String rent) {
        var unit = prices.stream().map(OfficialHousingRent.PricedUnit::unit).filter(u -> u.housingName().contains(complex) && u.housingType().equals(type)).findFirst().orElseThrow();
        assertEquals(deposit, unit.deposit());
        assertEquals(rent, unit.monthlyRent());
    }

    private List<Unit> units() throws Exception {
        return OfficialHousingSupply.read(resource("suwon-detail.html"), URL, json).units();
    }

    private List<Source> sources() throws Exception {
        return Arrays.asList(json.readValue(resource("suwon-price-tables.json"), Source[].class));
    }

    private String resource(String name) throws Exception {
        try (var stream = getClass().getResourceAsStream("/housing-supply/" + name)) {
            return new String(Objects.requireNonNull(stream).readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static Source replace(Source source, String before, String after) {
        return new Source(source.label(), source.url(), source.sha256(), source.status(), source.message(), source.excerpts(),
                source.context().stream().map(p -> new org.jibro.collection.extraction.ExtractionModels.Part(p.location(), p.text().replace(before, after))).toList());
    }
}
