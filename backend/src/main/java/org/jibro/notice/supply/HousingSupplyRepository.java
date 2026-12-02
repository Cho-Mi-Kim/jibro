package org.jibro.notice.supply;

import java.time.Instant;
import java.util.*;

import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.global.common.ApiException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

/**
 * Persistent supply projection. Public reads never download or parse official documents.
 */
@Repository
public class HousingSupplyRepository {
    public record Job(UUID id, int revision, String url, String sourceKey, String fingerprint,
                      String extractionFingerprint, List<Source> sources, boolean sourcesCurrent, UUID token) {
    }

    private static final String PUBLIC = "n.basic_review='PASS' AND NOT n.service_excluded AND (n.source_key IS NULL OR n.source_key NOT LIKE 'local-sample-%')";
    private static final String COLLECTABLE = """
            starts_with(n.source_key,'LH:') AND n.source_fingerprint IS NOT NULL AND n.lifecycle_state<>'CANCELLED'
            AND (n.end_date >= (now() AT TIME ZONE 'Asia/Seoul')::date-28
              OR n.end_date IS NULL AND n.published_date >= (now() AT TIME ZONE 'Asia/Seoul')::date-90)
            AND coalesce((SELECT c.official_url FROM notice_correction_check c WHERE c.notice_id=n.id),n.content->'evidence'->>'url')
              LIKE 'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?%'
            AND NOT EXISTS(SELECT 1 FROM notice_correction x WHERE x.original_notice_id=n.id)
            """;
    // A DB row-version token, not a document hash. ctid also distinguishes successive updates
    // inside one transaction; any rewrite may safely invalidate this short-lived projection.
    private static final String EXTRACTION = """
            LEFT JOIN LATERAL (SELECT CASE WHEN e.status IN ('READY','PARTIAL') AND e.finished_at IS NOT NULL THEN e.sources ELSE '[]'::jsonb END AS sources,e.source_fingerprint AS original_fingerprint,
                e.id::text || ':' || e.xmin::text || ':' || e.ctid::text AS fingerprint
              FROM notice_extraction e WHERE e.notice_id=n.id AND e.source_revision=n.revision
                ORDER BY e.created_at DESC,e.id DESC LIMIT 1) e ON true
            """;
    private static final String CURRENT = "s.source_revision=n.revision AND s.source_fingerprint=n.source_fingerprint AND s.extraction_fingerprint=coalesce(e.fingerprint,'') AND s.official_url=coalesce((SELECT c.official_url FROM notice_correction_check c WHERE c.notice_id=n.id),n.content->'evidence'->>'url')";
    private final JdbcTemplate db;
    private final ObjectMapper json;

    public HousingSupplyRepository(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    public HousingSupply publicFor(UUID id) {
        return db.query("SELECT n.id,s.results::text,s.checked_at,s.official_url,s.outcome,(" + COLLECTABLE + ") AS collectable,(" + CURRENT + " AND s.expires_at>now() AND " + COLLECTABLE + ") AS current FROM notice n LEFT JOIN notice_housing_supply s ON s.notice_id=n.id " + EXTRACTION + " WHERE n.id=? AND " + PUBLIC,
                (rs, i) -> {
                    boolean current = rs.getBoolean("current");
                    var units = current ? List.of(json.readValue(rs.getString("results"), HousingSupply.Unit[].class)) : List.<HousingSupply.Unit>of();
                    var checked = rs.getTimestamp("checked_at");
                    String state = !units.isEmpty() ? "AVAILABLE" : current || !rs.getBoolean("collectable") || "RETRY".equals(rs.getString("outcome")) ? "UNAVAILABLE" : "PENDING";
                    return new HousingSupply(id.toString(), current && checked != null ? checked.toInstant() : null, state, current ? rs.getString("official_url") : null, units);
                }, id).stream().findFirst().orElseThrow(ApiException::notFound);
    }

    public void discover() {
        db.update("""
                INSERT INTO notice_housing_supply(notice_id,source_revision,source_fingerprint,official_url,extraction_fingerprint)
                SELECT n.id,n.revision,n.source_fingerprint,coalesce(c.official_url,n.content->'evidence'->>'url'),coalesce(e.fingerprint,'')
                FROM notice n LEFT JOIN notice_correction_check c ON c.notice_id=n.id
                """ + EXTRACTION + " WHERE " + PUBLIC + " AND " + COLLECTABLE + """
                ON CONFLICT(notice_id) DO UPDATE SET source_revision=excluded.source_revision,
                  source_fingerprint=excluded.source_fingerprint,official_url=excluded.official_url,
                  extraction_fingerprint=excluded.extraction_fingerprint,results='[]',checked_at=NULL,expires_at=NULL,
                  source_sha256=NULL,next_check_at=now(),token=NULL,outcome='PENDING'
                WHERE notice_housing_supply.source_revision<>excluded.source_revision
                  OR notice_housing_supply.source_fingerprint<>excluded.source_fingerprint
                  OR notice_housing_supply.official_url<>excluded.official_url
                  OR notice_housing_supply.extraction_fingerprint<>excluded.extraction_fingerprint
                """);
    }

    public Optional<Job> claim() {
        UUID token = UUID.randomUUID();
        return db.query("""
                WITH candidate AS (SELECT s.notice_id,n.source_key,coalesce(e.sources,'[]')::text AS sources,(e.original_fingerprint IS NOT DISTINCT FROM n.source_fingerprint) AS sources_current
                  FROM notice_housing_supply s JOIN notice n ON n.id=s.notice_id
                """ + EXTRACTION + " WHERE s.next_check_at<=now() AND " + PUBLIC + " AND " + CURRENT + " AND " + COLLECTABLE + """
                  ORDER BY s.next_check_at,n.published_date DESC NULLS LAST,s.notice_id LIMIT 1 FOR UPDATE OF s SKIP LOCKED)
                UPDATE notice_housing_supply s SET token=?,next_check_at=now()+interval '10 minutes'
                  FROM candidate c WHERE s.notice_id=c.notice_id
                  RETURNING s.notice_id,s.source_revision,s.official_url,c.source_key,s.source_fingerprint,s.extraction_fingerprint,c.sources,c.sources_current,s.token
                """, (rs, i) -> new Job(rs.getObject(1, UUID.class), rs.getInt(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getString(6),
                List.of(json.readValue(rs.getString(7), Source[].class)), rs.getBoolean(8), rs.getObject(9, UUID.class)), token).stream().findFirst();
    }

    public void finish(Job job, List<HousingSupply.Unit> units, String sha, Instant checked) {
        db.update("""
                        UPDATE notice_housing_supply s SET results=cast(? AS jsonb),source_sha256=?,checked_at=?,expires_at=?,
                          next_check_at=now()+interval '6 hours',token=NULL,outcome=? FROM notice n
                        """ + EXTRACTION + " WHERE s.notice_id=? AND s.token=? AND n.id=s.notice_id AND " + CURRENT + " AND " + PUBLIC + " AND " + COLLECTABLE,
                json.writeValueAsString(units), sha, java.sql.Timestamp.from(checked), java.sql.Timestamp.from(checked.plusSeconds(8 * 3600)),
                units.isEmpty() ? "UNAVAILABLE" : "CONFIRMED", job.id(), job.token());
    }

    public void failed(Job job) {
        db.update("UPDATE notice_housing_supply SET token=NULL,outcome='RETRY',next_check_at=now()+interval '1 hour' WHERE notice_id=? AND token=?", job.id(), job.token());
    }
}
