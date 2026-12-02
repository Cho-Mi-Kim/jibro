package org.jibro.collection.supply;

import static org.mockito.Mockito.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

import org.jibro.collection.LhNoticeClient;
import org.jibro.collection.attachments.AttachmentFingerprintClient;
import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.extraction.BoundedDocumentParser;
import org.jibro.collection.extraction.ExtractionModels.Part;
import org.jibro.notice.supply.HousingSupplyRepository;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class HousingSupplyCollectorTest {
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021011&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=09&mi=1026";

    @Test
    void olderCollectionFingerprintRequiresBothCurrentFileHashesBeforeEnrichment() throws Exception {
        run(true);
    }

    @Test
    void changedOfficialFileBytesCannotReuseOldExtractedPrices() throws Exception {
        run(false);
    }

    @Test
    void failedFileFingerprintDoesNotDiscardHtmlSupplyFacts() throws Exception {
        run(false, true);
    }

    @Test
    void legacyPdfTextIsReReadFromCurrentlyListedFilesWithoutRevisingGuidance() throws Exception {
        fallback(false, false);
    }

    @Test
    void nativeWorkerFailureKeepsOfficialAreaAndFloorPlans() throws Exception {
        fallback(true, false);
    }

    @Test
    void freshPdfAndHwpxDisagreementCannotPublishPrices() throws Exception {
        fallback(false, true);
    }

    private void fallback(boolean workerFailure, boolean disagreement) throws Exception {
        var json = JsonMapper.builder().build();
        var sources = List.of(json.readValue(resource("wonju-price-tables.json"), Source[].class));
        var legacy = sources.stream().map(s -> new Source(s.label(), s.url(), s.sha256(), s.status(), s.message(), s.excerpts(),
                List.of(new Part("공고문 2쪽", "옛 선형 발췌; 표 구조 없음")))).toList();
        var store = mock(HousingSupplyRepository.class);
        var official = mock(AttachmentFingerprintClient.class);
        var parser = mock(BoundedDocumentParser.class);
        var job = new HousingSupplyRepository.Job(UUID.randomUUID(), 13, URL, LhNoticeClient.sourceKey(URL), "current", "legacy", legacy, false, UUID.randomUUID());
        when(official.html(URL)).thenReturn(resource("wonju-detail.html"));
        for (var s : sources) {
            String media = s.label().endsWith(".pdf") ? "application/pdf" : "application/zip";
            byte[] bytes = s.url().getBytes(StandardCharsets.UTF_8);
            when(official.download(s.url())).thenReturn(new AttachmentFingerprintClient.Download(
                    new AttachmentFingerprintClient.Fingerprint(s.sha256(), bytes.length, media), bytes));
            if (workerFailure)
                when(parser.parseNative(bytes, media)).thenThrow(new java.io.IOException("PARSER_TIMEOUT"));
            else when(parser.parseNative(bytes, media)).thenReturn(disagreement && media.equals("application/pdf")
                    ? s.context().stream().map(p -> new Part(p.location(), p.text().replace("43,990", "49,990"))).toList() : s.context());
        }
        var collector = new HousingSupplyCollector(store, official, json, parser);
        try {
            collector.refresh(job);
            verify(store).finish(eq(job), argThat(rows -> workerFailure
                    ? rows.size() == 5 && rows.stream().allMatch(u -> u.deposit() == null && u.exclusiveAreaM2() != null) && rows.stream().filter(u -> u.floorPlanUrl() != null).count() == 4
                    : disagreement ? rows.stream().filter(u -> u.housingType().equals("23")).allMatch(u -> u.deposit() == null)
                    : rows.size() == 10 && rows.stream().allMatch(u -> u.deposit() != null && u.monthlyRent() != null && u.priceEvidence().url().contains("#page=2&sha256="))), anyString(), any(Instant.class));
            verify(official, times(2)).download(anyString());
            verify(official, never()).fetch(anyString());
            verify(store, never()).failed(any());
        } finally {
            collector.close();
        }
    }

    private void run(boolean sameBytes) throws Exception {
        run(sameBytes, false);
    }

    private void run(boolean sameBytes, boolean fetchFailure) throws Exception {
        var json = JsonMapper.builder().build();
        String html = resource("wonju-detail.html");
        var sources = List.of(json.readValue(resource("wonju-price-tables.json"), Source[].class));
        var store = mock(HousingSupplyRepository.class);
        var official = mock(AttachmentFingerprintClient.class);
        var job = new HousingSupplyRepository.Job(UUID.randomUUID(), 14, URL, LhNoticeClient.sourceKey(URL), "new-list", "version", sources, false, UUID.randomUUID());
        when(official.html(URL)).thenReturn(html);
        for (var source : sources)
            if (source.label().endsWith(".pdf") || source.label().endsWith(".hwpx")) {
                if (fetchFailure)
                    when(official.fetch(source.url())).thenThrow(new java.io.IOException("ATTACHMENT_TIMEOUT"));
                else
                    when(official.fetch(source.url())).thenReturn(new AttachmentFingerprintClient.Fingerprint(sameBytes ? source.sha256() : "0".repeat(64), 100, "application/pdf"));
            }
        var collector = new HousingSupplyCollector(store, official, json, mock(BoundedDocumentParser.class));
        try {
            collector.refresh(job);
            verify(store).finish(eq(job), argThat(rows -> sameBytes ? rows.size() == 10 && rows.stream().allMatch(u -> u.deposit() != null && u.monthlyRent() != null)
                    : rows.size() == 5 && rows.stream().allMatch(u -> u.deposit() == null && u.monthlyRent() == null)), anyString(), any(Instant.class));
            verify(official, times(2)).fetch(anyString());
            if (sameBytes) verify(official, never()).download(anyString());
            verify(store, never()).failed(any());
        } finally {
            collector.close();
        }
    }

    private String resource(String name) throws Exception {
        try (var stream = getClass().getResourceAsStream("/housing-supply/" + name)) {
            return new String(Objects.requireNonNull(stream).readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
