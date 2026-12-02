package org.jibro.notice;

import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQuery;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.dsl.CaseBuilder;
import com.querydsl.core.types.dsl.Expressions;
import com.querydsl.jpa.impl.JPAQueryFactory;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.core.types.dsl.BooleanExpression;

import java.time.LocalDate;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.UUID;
import java.util.Collection;
import java.util.HashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeSet;

import org.jibro.notice.HousingModels.Page;
import org.springframework.stereotype.Repository;

@Repository
public class NoticeQueryRepository {
    private static final String OTHER_REGIONS_SUFFIX = " 외";
    private final JPAQueryFactory query;

    public record RegionalPublication(UUID id, String title, Instant listedAt) {
    }

    private static String filterRegion(String region) {
        return region.endsWith(OTHER_REGIONS_SUFFIX)
                ? region.substring(0, region.length() - OTHER_REGIONS_SUFFIX.length()) : region;
    }

    public NoticeQueryRepository(JPAQueryFactory query) {
        this.query = query;
    }

    private BooleanExpression publicNotice(QNoticeEntity n) {
        return n.basicReview.eq("PASS").and(n.serviceExcluded.isFalse())
                .and(n.sourceKey.isNull().or(n.sourceKey.startsWith("local-sample-").not()));
    }

    private BooleanExpression officialClosure(QNoticeEntity n) {
        return Expressions.stringTemplate("function('jsonb_extract_path_text', {0}, 'applicationClosure')", n.content)
                .isNotNull().or(n.sourceClosed.isTrue()).or(n.serviceClosed.isTrue());
    }

    private BooleanExpression hasReviewIssues(QNoticeEntity n) {
        var issues = Expressions.stringTemplate("function('jsonb_extract_path_text', {0}, 'reviewIssues')", n.content);
        return issues.isNotNull().and(issues.ne(Expressions.stringTemplate("'[]'")));
    }

    private BooleanExpression untilFilled(QNoticeEntity n) {
        return Expressions.booleanTemplate(
                "function('jsonb_path_exists', {0}, '{1s}') = true", n.content, OpenEndedApplication.JSON_PATH);
    }

    private BooleanExpression knownApplicationPeriod(QNoticeEntity n) {
        return n.startDate.isNotNull().and(n.endDate.isNotNull().or(untilFilled(n)));
    }

    private BooleanExpression applicationNotEnded(QNoticeEntity n, Instant now) {
        var today = now.atZone(ApplicationPeriod.SEOUL).toLocalDate();
        return n.applicationEndAt.gt(now).or(n.applicationEndAt.isNull().and(
                n.endDate.goe(today).or(n.endDate.isNull().and(untilFilled(n)))));
    }

    private JPAQuery<NoticeListSource> listQuery(QNoticeEntity n) {
        return query.select(Projections.constructor(NoticeListSource.class,
                n.id, n.title, n.agency, n.region, n.supportType, n.startDate, n.endDate, n.publishedDate,
                n.changeReview, n.guideReview, hasReviewIssues(n), officialClosure(n), untilFilled(n), n.collectedAt,
                n.lifecycleState, n.lifecycleReason, n.lifecycleEvidence, n.lifecycleCheckedAt, n.lifecycleRevision,
                n.applicationStartAt, n.applicationEndAt)).from(n).where(publicNotice(n));
    }

    List<NoticeListSource> publicItems(List<UUID> orderedIds) {
        if (orderedIds.isEmpty()) return List.of();
        var n = QNoticeEntity.noticeEntity;
        var byId = listQuery(n).where(n.id.in(orderedIds)).fetch().stream()
                .collect(java.util.stream.Collectors.toMap(NoticeListSource::id, item -> item));
        return orderedIds.stream().map(byId::get).filter(java.util.Objects::nonNull).toList();
    }

    Page<NoticeListSource> search(List<String> regions, List<String> types, List<String> statuses, String keyword,
                                  String sort, int page, int size, Instant now) {
        var n = QNoticeEntity.noticeEntity;
        var where = new BooleanBuilder(currentListing(n));
        if (statuses.isEmpty()) where.and(DefaultNoticeScope.visible(n, now));
        if (!regions.isEmpty()) where.and(matchesRegions(n, regions));
        if (!types.isEmpty()) where.and(n.supportType.in(types));
        if (!keyword.isBlank())
            where.and(n.title.containsIgnoreCase(keyword).or(n.agency.containsIgnoreCase(keyword)).or(n.region.containsIgnoreCase(keyword)));
        LocalDate today = now.atZone(ApplicationPeriod.SEOUL).toLocalDate();
        var closed = officialClosure(n);
        var officiallyClosed = n.lifecycleState.eq("NORMAL").and(closed);
        var knownPeriod = knownApplicationPeriod(n);
        var started = n.applicationStartAt.loe(now).or(n.applicationStartAt.isNull().and(n.startDate.loe(today)));
        var ended = n.applicationEndAt.loe(now).or(n.applicationEndAt.isNull().and(n.endDate.lt(today)));
        var notStarted = n.applicationStartAt.gt(now).or(n.applicationStartAt.isNull().and(n.startDate.gt(today)));
        var notEnded = applicationNotEnded(n, now);
        var normal = n.lifecycleState.eq("NORMAL").and(knownPeriod).and(closed.not());
        if (!statuses.isEmpty()) {
            var s = new BooleanBuilder();
            if (statuses.contains("CLOSED")) s.or(officiallyClosed.or(normal.and(ended)));
            if (statuses.contains("UPCOMING")) s.or(normal.and(notStarted).and(notEnded));
            if (statuses.contains("OPEN")) s.or(normal.and(started).and(notEnded));
            if (statuses.contains("UNKNOWN"))
                s.or(n.lifecycleState.eq("NORMAL").and(closed.not()).and(knownPeriod.not()));
            if (statuses.contains("EARLY_CLOSED")) s.or(n.lifecycleState.eq("EARLY_CLOSED"));
            if (statuses.contains("CANCELLED")) s.or(n.lifecycleState.eq("CANCELLED"));
            where.and(s);
        }
        var stateOrder = new CaseBuilder()
                .when(n.lifecycleState.in("EARLY_CLOSED", "CANCELLED").or(officiallyClosed).or(normal.and(ended))).then(2)
                .when(normal.and(started).and(notEnded)).then(0)
                .when(normal.and(notStarted).and(notEnded)).then(1)
                .otherwise(3);
        // JSONB text extraction treats a missing or JSON-null issue list as SQL NULL.
        // Keep this before pagination; sorting only the returned page hides available guidance.
        var guidanceOrder = new CaseBuilder()
                .when(n.changeReview.isTrue()).then(2)
                .when(n.guideReview.eq("PASS").and(hasReviewIssues(n))).then(1)
                .when(n.guideReview.eq("PASS")).then(0)
                .when(n.guideReview.eq("UNSUPPORTED")).then(3)
                .otherwise(2);
        OrderSpecifier<?>[] ordering = switch (sort) {
            case "newest" -> new OrderSpecifier<?>[]{n.publishedDate.desc().nullsLast(), n.id.asc()};
            case "deadline" -> new OrderSpecifier<?>[]{n.endDate.asc().nullsLast(), n.id.asc()};
            default ->
                    new OrderSpecifier<?>[]{stateOrder.asc(), guidanceOrder.asc(), n.endDate.asc().nullsLast(), n.publishedDate.desc().nullsLast(), n.id.asc()};
        };
        long total = Optional.ofNullable(query.select(n.count()).from(n).where(publicNotice(n), where).fetchOne()).orElse(0L);
        var listing = listQuery(n).where(where);
        if (regions.stream().anyMatch(region -> !region.equals("전국"))) {
            var nationwide = n.region.eq("전국").or(hasVerifiedRegion(n, List.of("전국")));
            listing.orderBy(new CaseBuilder().when(nationwide).then(1).otherwise(0).asc());
        }
        var items = listing.orderBy(ordering).offset((long) page * size).limit(size).fetch();
        return new Page<>(items, page, size, total, (total + size - 1) / size);
    }

    private BooleanExpression hasVerifiedRegion(QNoticeEntity n, Collection<String> regions) {
        var supply = QNoticeSupplyRegionEntity.noticeSupplyRegionEntity;
        return JPAExpressions.selectOne().from(supply)
                .where(supply.noticeId.eq(n.id), supply.sourceFingerprint.eq(n.sourceFingerprint), supply.region.in(regions)).exists();
    }

    private BooleanExpression matchesRegions(QNoticeEntity n, Collection<String> regions) {
        var sourceRegions = new LinkedHashSet<String>();
        sourceRegions.add("전국");
        var aliases = SupplyRegionNames.officialNames();
        for (String region : regions) {
            String base = filterRegion(region);
            sourceRegions.add(base);
            sourceRegions.add(base + OTHER_REGIONS_SUFFIX);
            String official = aliases.get(base);
            if (official != null) aliases.forEach((alias, name) -> {
                if (name.equals(official)) {
                    sourceRegions.add(alias);
                    sourceRegions.add(alias + OTHER_REGIONS_SUFFIX);
                }
            });
        }
        return n.region.in(sourceRegions).or(hasVerifiedRegion(n, sourceRegions));
    }

    /**
     * Only lightweight listing metadata is read; no question/document JSON hydration.
     */
    public List<RegionalPublication> regionalPublications(List<String> regions, Instant since, Instant now) {
        if (regions.isEmpty()) return List.of();
        var n = QNoticeEntity.noticeEntity;
        Instant oldest = now.minus(java.time.Duration.ofDays(30));
        Instant after = since.isAfter(oldest) ? since : oldest;
        return query.select(Projections.constructor(RegionalPublication.class, n.id, n.title, n.firstListedAt))
                .from(n).where(publicNotice(n), currentListing(n), matchesRegions(n, regions),
                        n.firstListedAt.gt(after), n.firstListedAt.loe(now), n.lifecycleState.eq("NORMAL"),
                        officialClosure(n).not(), knownApplicationPeriod(n), applicationNotEnded(n, now))
                .orderBy(n.firstListedAt.desc(), n.id.asc()).fetch();
    }

    public Map<UUID, List<String>> verifiedRegions(Collection<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        var n = QNoticeEntity.noticeEntity;
        var scope = QNoticeSupplyRegionEntity.noticeSupplyRegionEntity;
        var rows = query.select(scope.noticeId, scope.region).from(scope, n)
                .where(scope.noticeId.in(ids), scope.noticeId.eq(n.id), scope.sourceFingerprint.eq(n.sourceFingerprint)).fetch();
        var result = new HashMap<UUID, List<String>>();
        for (var row : rows)
            result.computeIfAbsent(row.get(scope.noticeId), key -> new ArrayList<>()).add(row.get(scope.region));
        return result;
    }

    public Map<String, List<String>> filters() {
        var n = QNoticeEntity.noticeEntity;
        var visible = n.basicReview.eq("PASS").and(n.serviceExcluded.isFalse()).and(n.sourceKey.isNull().or(n.sourceKey.startsWith("local-sample-").not()))
                .and(currentListing(n));
        var regions = query.select(n.region).distinct().from(n).where(visible).orderBy(n.region.asc()).fetch();
        var options = new TreeSet<String>();
        regions.forEach(region -> options.add(filterRegion(region)));
        var supply = QNoticeSupplyRegionEntity.noticeSupplyRegionEntity;
        options.addAll(query.select(supply.region).distinct().from(n, supply).where(visible,
                supply.noticeId.eq(n.id), supply.sourceFingerprint.eq(n.sourceFingerprint)).fetch());
        return Map.of("regions", List.copyOf(options),
                "types", query.select(n.supportType).distinct().from(n).where(visible).orderBy(n.supportType.asc()).fetch());
    }

    /**
     * Official notice identities remain related when guidance/content revisions change.
     * A hidden replacement must not remove the only readable listing. No title similarity is used.
     */
    private BooleanExpression currentListing(QNoticeEntity original) {
        var link = new QNoticeCorrectionEntity("listingCorrection");
        var replacement = new QNoticeEntity("listingReplacement");
        return JPAExpressions.selectOne().from(link, replacement)
                .where(link.originalId.eq(original.id), link.correctedId.eq(replacement.id),
                        replacement.basicReview.eq("PASS"), replacement.serviceExcluded.isFalse(), replacement.sourceKey.startsWith("LH:"))
                .notExists();
    }

}
