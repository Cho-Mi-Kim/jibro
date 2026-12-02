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

class SuwonHousingSupplyCollectorTest {
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021149&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=10&mi=1026";

    @Test
    @SuppressWarnings("unchecked")
    void currentOfficialFilesAreReadInIsolatedWorkersAndKeepApplicantAndUnitScopes() throws Exception {
        var official = mock(AttachmentFingerprintClient.class);
        var store = mock(HousingSupplyRepository.class);
        var job = new HousingSupplyRepository.Job(UUID.randomUUID(), 62, URL, LhNoticeClient.sourceKey(URL), "latest", "legacy-extraction", List.of(), false, UUID.randomUUID());
        when(official.html(URL)).thenReturn(new String(resource("suwon-detail.html"), StandardCharsets.UTF_8));
        when(official.download(anyString())).thenThrow(new java.io.IOException("NON_RENT_ATTACHMENT"));
        download(official, "suwon.pdf", "69617331", "application/pdf", "7d6c8da2fe97bf275a7bf2a04070e03c087c2314fe6983aba65c9fc1fc819c42");
        download(official, "suwon.hwpx", "69617330", "application/zip", "e94d471951c5173f907a229b0e66f5257fe8a2a2bfa75e5e424cad922fd3d978");
        var collector = new HousingSupplyCollector(store, official, JsonMapper.builder().build(), new BoundedDocumentParser());
        try {
            collector.refresh(job);
            ArgumentCaptor<List<HousingSupply.Unit>> captured = ArgumentCaptor.forClass(List.class);
            verify(store).finish(eq(job), captured.capture(), anyString(), any(Instant.class));
            verify(store, never()).failed(any());
            var units = captured.getValue();
            assertEquals(13, units.size());
            assertTrue(units.stream().allMatch(u -> u.deposit() != null && u.monthlyRent() != null));
            assertTrue(units.stream().allMatch(u -> u.priceEvidence() != null && u.priceEvidence().url().endsWith("#page=5&sha256=7d6c8da2fe97bf275a7bf2a04070e03c087c2314fe6983aba65c9fc1fc819c42")));
            assertEquals(Set.of("23,460,000원/103,610원", "24,840,000원/109,710원"), units.stream()
                    .filter(u -> u.housingName().contains("A-1") && u.housingType().startsWith("14A"))
                    .map(u -> u.deposit() + "/" + u.monthlyRent()).collect(java.util.stream.Collectors.toSet()));
            assertFalse(units.stream().anyMatch(u -> u.housingType().startsWith("14B")));
            var typeC = units.stream().filter(u -> u.housingType().startsWith("26C")).toList();
            assertEquals(3, typeC.size());
            assertTrue(typeC.stream().allMatch(u -> u.exclusiveAreaM2().toPlainString().equals("26.71") && u.floorPlanUrl() == null));
            assertEquals(10, units.stream().filter(u -> u.floorPlanUrl() != null).count());
        } finally {
            collector.close();
        }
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
