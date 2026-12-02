package org.jibro.collection.supply;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneId;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

import jakarta.annotation.PreDestroy;
import org.jibro.collection.LhNoticeClient;
import org.jibro.collection.attachments.AttachmentFingerprintClient;
import org.jibro.collection.extraction.BoundedDocumentParser;
import org.jibro.collection.extraction.ExtractionModels.Link;
import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.notice.supply.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

/**
 * One bounded background worker; supply requests only read the persisted projection.
 */
@Service
@ConditionalOnProperty(name = "app.housing-supply.enabled", havingValue = "true", matchIfMissing = true)
public class HousingSupplyCollector {
    private static final Logger LOG = LoggerFactory.getLogger(HousingSupplyCollector.class);
    private final HousingSupplyRepository store;
    private final AttachmentFingerprintClient official;
    private final ObjectMapper json;
    private final BoundedDocumentParser parser;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean running = new AtomicBoolean();

    public HousingSupplyCollector(HousingSupplyRepository store, AttachmentFingerprintClient official, ObjectMapper json, BoundedDocumentParser parser) {
        this.store = store;
        this.official = official;
        this.json = json;
        this.parser = parser;
    }

    @Scheduled(initialDelayString = "${HOUSING_SUPPLY_INITIAL_MS:20000}", fixedDelayString = "${HOUSING_SUPPLY_POLL_MS:30000}")
    public void tick() {
        if (!running.compareAndSet(false, true)) return;
        try {
            worker.execute(() -> {
                try {
                    store.discover();
                    for (int i = 0; i < 3 && !Thread.currentThread().isInterrupted(); i++) {
                        var job = store.claim();
                        if (job.isEmpty()) break;
                        refresh(job.get());
                    }
                } catch (Exception failure) {
                    LOG.warn("Housing supply queue deferred ({})", failure.getClass().getSimpleName());
                } finally {
                    running.set(false);
                }
            });
        } catch (RejectedExecutionException stopping) {
            running.set(false);
        }
    }

    void refresh(HousingSupplyRepository.Job job) {
        try {
            if (!LhNoticeClient.sourceKey(job.url()).equals(job.sourceKey()))
                throw new IllegalArgumentException("SUPPLY_SOURCE_MISMATCH");
            String html = official.html(job.url());
            Instant checked = Instant.now();
            var result = OfficialHousingSupply.read(html, job.url(), json);
            var attachments = org.jibro.collection.extraction.OfficialDetailParser.attachments(html, job.url());
            var currentFiles = attachments.stream()
                    .map(org.jibro.collection.extraction.ExtractionModels.Link::url).collect(java.util.stream.Collectors.toSet());
            var currentSources = currentPriceSources(job, currentFiles);
            var prices = OfficialHousingRent.enrich(result.units(), currentSources, checked.atZone(ZoneId.of("Asia/Seoul")).toLocalDate().toString());
            if (prices.stream().anyMatch(p -> p.unit().deposit() == null || p.unit().monthlyRent() == null)) {
                var freshSources = freshPriceSources(attachments);
                var missing = prices.stream().filter(p -> p.unit().deposit() == null || p.unit().monthlyRent() == null).map(OfficialHousingRent.PricedUnit::unit).toList();
                var refreshed = OfficialHousingRent.enrich(missing, freshSources, checked.atZone(ZoneId.of("Asia/Seoul")).toLocalDate().toString());
                // A failed/unsupported re-read must not discard already verified prices or HTML facts.
                prices = prices.stream().flatMap(p -> p.unit().deposit() == null || p.unit().monthlyRent() == null
                        ? refreshed.stream().filter(f -> f.unit().id().equals(p.unit().id()) || f.unit().id().startsWith(p.unit().id() + "-"))
                        : java.util.stream.Stream.of(p)).toList();
            }
            List<HousingSupply.Unit> units = prices.stream().map(p -> {
                var u = p.unit();
                return new HousingSupply.Unit(u.id(), u.housingName(), u.housingType(), u.exclusiveAreaM2(), amount(u.deposit()), amount(u.monthlyRent()),
                        u.floorPlanFileId() == null ? null : "https://apply.lh.or.kr/lhapply/lhFile.do?fileid=" + u.floorPlanFileId(), p.evidence());
            }).toList();
            String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(html.getBytes(StandardCharsets.UTF_8)));
            store.finish(job, units, sha, checked);
        } catch (Exception failure) {
            if (failure instanceof InterruptedException) Thread.currentThread().interrupt();
            store.failed(job);
            LOG.warn("Housing supply deferred for {} ({})", job.id(), failure.getClass().getSimpleName());
        }
    }

    private List<org.jibro.collection.extraction.ExtractionModels.Source> currentPriceSources(HousingSupplyRepository.Job job, Set<String> currentFiles) throws Exception {
        var sources = job.sources().stream().filter(source -> currentFiles.contains(source.url())
                        && source.label() != null && source.label().toLowerCase(Locale.ROOT).matches(".*\\.(?:pdf|hwpx)$"))
                .limit(4).toList();
        // Old PDF extracts may contain only linear text. They cannot pass the two-format table check;
        // go straight to the bounded native re-read instead of downloading the same files for hashes.
        if (sources.stream().filter(source -> source.context().stream().anyMatch(part -> part.text().contains("TABLE id=")))
                .map(source -> source.label().toLowerCase(Locale.ROOT).replaceAll(".*\\.", "")).distinct().count() < 2)
            return List.of();
        if (job.sourcesCurrent()) return sources;
        // A closure-only list refresh keeps the notice revision but changes its collection fingerprint.
        // Older extraction bytes are reusable only after their still-listed official files match again.
        var verified = new ArrayList<org.jibro.collection.extraction.ExtractionModels.Source>();
        for (var source : sources) {
            if (Thread.currentThread().isInterrupted()) throw new InterruptedException();
            try {
                if (source.sha256() != null && source.sha256().equals(official.fetch(source.url()).sha256()))
                    verified.add(source);
            } catch (InterruptedException interrupted) {
                throw interrupted;
            } catch (Exception unavailable) {
                LOG.debug("Housing supply fingerprint unavailable ({})", unavailable.getClass().getSimpleName());
            }
        }
        return List.copyOf(verified);
    }

    private List<Source> freshPriceSources(List<Link> attachments) throws InterruptedException {
        var sources = new ArrayList<Source>();
        for (var link : attachments.stream().filter(link -> link.label() != null && link.label().toLowerCase(Locale.ROOT).matches(".*\\.(?:pdf|hwpx)$")
                        && link.url().matches("https://apply\\.lh\\.or\\.kr/lhapply/lhFile\\.do\\?fileid=[0-9]{1,20}"))
                .distinct().limit(4).toList()) {
            if (Thread.currentThread().isInterrupted()) throw new InterruptedException();
            try {
                var download = official.download(link.url());
                var fingerprint = download.fingerprint();
                var context = parser.parseNative(download.bytes(), fingerprint.mediaType());
                sources.add(new Source(link.label(), link.url(), fingerprint.sha256(), "EXTRACTED", null, List.of(), context));
            } catch (InterruptedException interrupted) {
                throw interrupted;
            } catch (Exception unavailable) {
                LOG.debug("Housing supply native source unavailable ({})", unavailable.getClass().getSimpleName());
            }
        }
        return List.copyOf(sources);
    }

    private static String amount(String value) {
        if (value == null) return null;
        return String.format(Locale.ROOT, "%,d원", Long.parseLong(value));
    }

    @PreDestroy
    void close() {
        worker.shutdownNow();
    }
}
