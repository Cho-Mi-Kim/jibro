package org.jibro.collection.supply;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;

import org.jibro.collection.LhNoticeClient;
import org.jibro.collection.attachments.AttachmentFingerprintClient;
import org.jibro.collection.extraction.BoundedDocumentParser;
import org.jibro.notice.supply.HousingSupply;
import org.jibro.notice.supply.HousingSupplyRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

class PohangHousingSupplyCollectorTest {
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300020963&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=10&mi=1026";

    @Test
    @SuppressWarnings("unchecked")
    void currentOfficialFilesKeepBaselinePricesAndEveryApplicantScope() throws Exception {
        var official = mock(AttachmentFingerprintClient.class);
        var store = mock(HousingSupplyRepository.class);
        var job = new HousingSupplyRepository.Job(UUID.randomUUID(), 7, URL, LhNoticeClient.sourceKey(URL), "latest", "legacy-extraction", List.of(), false, UUID.randomUUID());
        when(official.html(URL)).thenReturn(new String(resource("pohang-detail.html"), StandardCharsets.UTF_8));
        when(official.download(anyString())).thenThrow(new java.io.IOException("NON_RENT_ATTACHMENT"));
        download(official, "pohang.pdf", "69143584", "application/pdf", "f5a88f267a5931d8423e14d62f35ee6cff02ac19e8bbf2404e05c48542567a19");
        download(official, "pohang.hwpx", "69143529", "application/zip", "321bf223e8a9fbe1724fcf3fef9cad1cb914e27a297df531f3b974e167d0fb6d");
        var collector = new HousingSupplyCollector(store, official, JsonMapper.builder().build(), new BoundedDocumentParser());
        try {
            collector.refresh(job);
            ArgumentCaptor<List<HousingSupply.Unit>> captured = ArgumentCaptor.forClass(List.class);
            verify(store).finish(eq(job), captured.capture(), anyString(), any(Instant.class));
            verify(store, never()).failed(any());
            var units = captured.getValue();
            assertEquals(11, units.size());
            assertTrue(units.stream().allMatch(u -> u.deposit() != null && u.monthlyRent() != null && !u.monthlyRent().equals("0원")));
            assertTrue(units.stream().allMatch(u -> u.priceEvidence() != null && u.priceEvidence().url().endsWith("#page=6&sha256=f5a88f267a5931d8423e14d62f35ee6cff02ac19e8bbf2404e05c48542567a19")));
            assertEquals(5, units.stream().filter(u -> u.housingType().startsWith("21A")).count());
            assertEquals(5, units.stream().filter(u -> u.housingType().startsWith("26A")).count());
            assertPrice(units, "21A", "청년(소득 없음)", "12,614,000원", "57,810원");
            assertPrice(units, "21A", "청년(소득 있음)", "13,356,000원", "61,210원");
            assertPrice(units, "21A", "산업단지근로자", "14,840,000원", "68,010원");
            assertPrice(units, "21A", "고령자", "14,098,000원", "64,610원");
            assertPrice(units, "21A", "통합공임일반", "14,840,000원", "68,010원");
            assertPrice(units, "26A", "청년(소득 없음)", "14,654,000원", "67,160원");
            assertPrice(units, "26A", "청년(소득 있음)", "15,516,000원", "71,110원");
            assertPrice(units, "26A", "산업단지근로자", "17,240,000원", "79,010원");
            assertPrice(units, "26A", "고령자", "16,378,000원", "75,060원");
            assertPrice(units, "26A", "통합공임일반", "17,240,000원", "79,010원");
            assertPrice(units, "26B", "고령자(주거약자)", "16,378,000원", "75,060원");
            var accessible = units.stream().filter(u -> u.housingType().startsWith("26B")).toList();
            assertEquals(1, accessible.size());
            assertTrue(accessible.get(0).housingType().contains("고령자") && accessible.get(0).housingType().contains("주거약자"));
            assertEquals("16,378,000원", accessible.get(0).deposit());
            assertEquals("75,060원", accessible.get(0).monthlyRent());
            assertEquals("26.58", accessible.get(0).exclusiveAreaM2().toPlainString());
        } finally {
            collector.close();
        }
    }

    private void assertPrice(List<HousingSupply.Unit> units, String type, String applicant, String deposit, String rent) {
        var matches = units.stream().filter(u -> u.housingType().startsWith(type) && u.housingType().endsWith(" · " + applicant)).toList();
        assertEquals(1, matches.size(), type + " / " + applicant);
        assertEquals(deposit, matches.get(0).deposit());
        assertEquals(rent, matches.get(0).monthlyRent());
        assertEquals(type.equals("21A") ? "21.83" : "26.58", matches.get(0).exclusiveAreaM2().toPlainString());
    }

    private void download(AttachmentFingerprintClient official, String filename, String fileId, String media, String expectedSha) throws Exception {
        byte[] bytes = resource(filename);
        String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        assertEquals(expectedSha, sha);
        doReturn(new AttachmentFingerprintClient.Download(new AttachmentFingerprintClient.Fingerprint(sha, bytes.length, media), bytes))
                .when(official).download("https://apply.lh.or.kr/lhapply/lhFile.do?fileid=" + fileId);
    }

    private byte[] resource(String filename) throws Exception {
        try (var input = getClass().getResourceAsStream("/housing-supply/" + filename)) {
            return Objects.requireNonNull(input).readAllBytes();
        }
    }
}
