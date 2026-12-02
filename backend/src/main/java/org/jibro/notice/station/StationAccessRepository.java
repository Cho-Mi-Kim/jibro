package org.jibro.notice.station;

import java.time.Instant;
import java.util.*;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

@Repository
public class StationAccessRepository {
    public record Job(UUID id, String url, String fingerprint, UUID token) {
    }

    private final JdbcTemplate db;
    private final ObjectMapper json;

    public StationAccessRepository(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    public Map<UUID, List<StationAccess>> publicFor(List<UUID> ids, Instant now) {
        if (ids.isEmpty()) return Map.of();
        var args = new ArrayList<Object>(ids);
        args.add(java.sql.Timestamp.from(now));
        Map<UUID, List<StationAccess>> result = new HashMap<>();
        db.query("""
                SELECT s.notice_id,s.results::text FROM notice_station_access s JOIN notice n ON n.id=s.notice_id
                WHERE s.notice_id IN (%s) AND s.expires_at > ? AND s.source_fingerprint=n.source_fingerprint
                  AND n.basic_review='PASS' AND NOT n.service_excluded AND n.lifecycle_state='NORMAL'
                """.formatted(String.join(",", Collections.nCopies(ids.size(), "?"))), rs -> {
            var entries = Arrays.stream(json.readValue(rs.getString(2), StationAccess[].class))
                    .filter(item -> item.expiresAt().isAfter(now)).toList();
            if (!entries.isEmpty()) result.put(rs.getObject(1, UUID.class), entries);
        }, args.toArray());
        return result;
    }

    public void discover() {
        // API-derived data is never used after expiry, including when refresh fails or the key is disabled.
        db.update("UPDATE notice_station_access SET results='[]' WHERE expires_at<=now() AND results<>'[]'::jsonb");
        db.update("DELETE FROM station_api_usage WHERE usage_day < (now() AT TIME ZONE 'Asia/Seoul')::date-7");
        db.update("""
                INSERT INTO notice_station_access(notice_id,source_fingerprint)
                SELECT n.id,n.source_fingerprint FROM notice n
                WHERE n.basic_review='PASS' AND NOT n.service_excluded AND n.lifecycle_state='NORMAL'
                  AND starts_with(n.source_key,'LH:') AND n.source_fingerprint IS NOT NULL
                  AND NOT n.source_closed AND NOT n.service_closed AND n.content->>'applicationClosure' IS NULL
                  AND n.end_date >= (now() AT TIME ZONE 'Asia/Seoul')::date
                  AND (n.application_end_at IS NULL OR n.application_end_at>now())
                  AND NOT EXISTS (SELECT 1 FROM notice_correction c JOIN notice t ON t.id=c.corrected_notice_id
                      WHERE c.original_notice_id=n.id AND t.basic_review='PASS' AND NOT t.service_excluded)
                ON CONFLICT(notice_id) DO UPDATE SET source_fingerprint=excluded.source_fingerprint,
                    results='[]',checked_at=NULL,expires_at=NULL,next_check_at=now(),token=NULL,outcome='PENDING'
                WHERE notice_station_access.source_fingerprint<>excluded.source_fingerprint
                """);
    }

    public Optional<Job> claim() {
        return db.query("""
                        WITH candidate AS (
                            SELECT s.notice_id,n.content->'evidence'->>'url' AS url FROM notice_station_access s
                            JOIN notice n ON n.id=s.notice_id
                            WHERE s.next_check_at<=now() AND s.source_fingerprint=n.source_fingerprint
                              AND n.basic_review='PASS' AND NOT n.service_excluded AND n.lifecycle_state='NORMAL'
                              AND NOT n.source_closed AND NOT n.service_closed AND n.content->>'applicationClosure' IS NULL
                              AND n.end_date >= (now() AT TIME ZONE 'Asia/Seoul')::date
                              AND (n.application_end_at IS NULL OR n.application_end_at>now())
                              AND NOT EXISTS (SELECT 1 FROM notice_correction c JOIN notice t ON t.id=c.corrected_notice_id
                                  WHERE c.original_notice_id=n.id AND t.basic_review='PASS' AND NOT t.service_excluded)
                            ORDER BY s.next_check_at,n.published_date DESC,s.notice_id LIMIT 1 FOR UPDATE OF s SKIP LOCKED
                        ) UPDATE notice_station_access s SET token=?,next_check_at=now()+interval '30 minutes'
                        FROM candidate c WHERE s.notice_id=c.notice_id RETURNING s.notice_id,c.url,s.source_fingerprint,s.token
                        """, (rs, i) -> new Job(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getObject(4, UUID.class)),
                UUID.randomUUID()).stream().findFirst();
    }

    public void finish(Job job, List<StationAccess> results, Instant checked, String outcome) {
        db.update("""
                UPDATE notice_station_access s SET results=cast(? AS jsonb),checked_at=?,expires_at=?,
                    next_check_at=now()+interval '20 hours',token=NULL,outcome=? FROM notice n
                WHERE s.notice_id=? AND s.token=? AND n.id=s.notice_id AND n.source_fingerprint=s.source_fingerprint
                """, json.writeValueAsString(results), java.sql.Timestamp.from(checked), java.sql.Timestamp.from(checked.plusSeconds(23 * 3600)), outcome, job.id(), job.token());
    }

    public void failed(Job job, String outcome) {
        db.update("""
                UPDATE notice_station_access SET token=NULL,outcome=?,next_check_at=now()+interval '1 hour'
                WHERE notice_id=? AND token=?
                """, outcome, job.id(), job.token());
    }

    public boolean reserve(String group, int limit) {
        return db.update("""
                INSERT INTO station_api_usage(usage_day,api_group,requests)
                VALUES ((now() AT TIME ZONE 'Asia/Seoul')::date,?,1)
                ON CONFLICT(usage_day,api_group) DO UPDATE SET requests=station_api_usage.requests+1
                WHERE station_api_usage.requests < ?
                """, group, limit) == 1;
    }
}
