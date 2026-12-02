package org.jibro.collection.station;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

import jakarta.annotation.PreDestroy;
import org.jibro.collection.LhNoticeClient;
import org.jibro.collection.attachments.AttachmentFingerprintClient;
import org.jibro.notice.station.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "app.station-access.enabled", havingValue = "true")
public class StationAccessCollector {
    private static final Logger LOG = LoggerFactory.getLogger(StationAccessCollector.class);
    private final StationAccessRepository store;
    private final AttachmentFingerprintClient official;
    private final TmapWalkingClient tmap;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean running = new AtomicBoolean();

    public StationAccessCollector(StationAccessRepository store, AttachmentFingerprintClient official, TmapWalkingClient tmap) {
        this.store = store;
        this.official = official;
        this.tmap = tmap;
    }

    @Scheduled(initialDelayString = "${STATION_ACCESS_INITIAL_MS:15000}", fixedDelayString = "${STATION_ACCESS_POLL_MS:60000}")
    public void tick() {
        if (!running.compareAndSet(false, true)) return;
        worker.execute(() -> {
            try {
                store.discover();
                if (!tmap.configured()) return;
                for (int i = 0; i < 3 && !Thread.currentThread().isInterrupted(); i++) {
                    var job = store.claim();
                    if (job.isEmpty()) break;
                    refresh(job.get());
                }
            } finally {
                running.set(false);
            }
        });
    }

    void refresh(StationAccessRepository.Job job) {
        try {
            if (!LhNoticeClient.sourceKey(job.url()).startsWith("LH:"))
                throw new IllegalArgumentException("INVALID_HOUSING_SOURCE");
            Instant checked = Instant.now();
            var locations = OfficialHousingLocations.read(official.html(job.url()), job.url());
            if (locations.size() > 60) throw new IllegalArgumentException("HOUSING_SCOPE_TOO_LARGE");
            List<StationAccess> results = new ArrayList<>();
            for (var location : locations) {
                if (Thread.currentThread().isInterrupted()) throw new InterruptedException();
                var start = tmap.housing(location);
                if (start.isEmpty()) continue;
                for (var station : tmap.stations(start.get())) {
                    var route = tmap.walk(start.get(), station);
                    if (route.isEmpty()) continue;
                    results.add(new StationAccess(location.name(), location.address(), station.name(), route.get().meters(),
                            route.get().seconds(), job.url(), checked, checked.plusSeconds(23 * 3600)));
                    break;
                }
            }
            store.finish(job, results, checked, locations.isEmpty() ? "NO_OFFICIAL_ADDRESS" : results.isEmpty() ? "NO_CONFIRMED_ROUTE" : "CONFIRMED");
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            store.failed(job, ex instanceof TmapWalkingClient.QuotaExceeded ? "DAILY_LIMIT" : "RETRY");
            LOG.warn("Station access deferred for {} ({})", job.id(), ex.getClass().getSimpleName());
        }
    }

    @PreDestroy
    void close() {
        worker.shutdownNow();
    }
}
