package org.jibro.collection.supply;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

import org.jibro.collection.extraction.BoundedDocumentParser;
import org.jibro.collection.extraction.ExtractionModels.Source;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/**
 * Exercises the actual isolated native worker, rather than reusing a pre-parsed table fixture.
 */
class HousingSupplyNativeTest {
    @Test
    void nativeWorkerRecoversBothOfficialFormatsAndTheirTenPriceOptions() throws Exception {
        var json = JsonMapper.builder().build();
        var originals = json.readValue(new String(resource("wonju-price-tables.json"), StandardCharsets.UTF_8), Source[].class);
        var current = new ArrayList<Source>();
        var worker = new BoundedDocumentParser();
        for (var original : originals) {
            boolean pdf = original.label().endsWith(".pdf");
            byte[] bytes = resource(pdf ? "wonju.pdf" : "wonju.hwpx");
            assertEquals(original.sha256(), HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)));
            var parts = worker.parseNative(bytes, pdf ? "application/pdf" : "application/zip");
            assertTrue(parts.stream().anyMatch(p -> p.text().contains(pdf ? "⟦PDF:TABLE" : "⟦HWPX:TABLE")));
            current.add(new Source(original.label(), original.url(), original.sha256(), "EXTRACTED", null, List.of(), parts));
        }
        String html = new String(resource("wonju-detail.html"), StandardCharsets.UTF_8);
        String url = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021011&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026";
        var units = OfficialHousingSupply.read(html, url, json).units();
        var prices = OfficialHousingRent.enrich(units, current, "2026-12-02");
        assertEquals(10, prices.size());
        assertTrue(prices.stream().allMatch(p -> p.unit().deposit() != null && p.unit().monthlyRent() != null));
        assertEquals("2210000", prices.get(0).unit().deposit());
        assertEquals("43990", prices.get(0).unit().monthlyRent());
        assertEquals("공고문 2쪽 · 임대조건", prices.get(0).evidence().label());
    }

    private byte[] resource(String file) throws Exception {
        try (var input = getClass().getResourceAsStream("/housing-supply/" + file)) {
            return Objects.requireNonNull(input).readAllBytes();
        }
    }
}
