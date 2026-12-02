package org.jibro.collection.supply;

import java.math.BigDecimal;
import java.util.*;

import org.jibro.collection.extraction.ExtractionModels.Part;
import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.review.local.DocumentContextReader;
import org.jibro.collection.review.local.DocumentContextReader.BoundedCell;
import org.jibro.collection.review.local.DocumentContextReader.Reading;
import org.jibro.notice.HousingModels.Evidence;
import org.jibro.collection.supply.OfficialHousingSupply.Unit;

/**
 * Enriches missing prices only when complete PDF and HWPX tables agree on the same unit and price group.
 */
public final class OfficialHousingRent {
    public record PricedUnit(Unit unit, Evidence evidence) {
    }

    private record Plan(String housing, String type, BigDecimal area) {
    }

    record Price(String housing, String type, String group, String deposit, String rent, Evidence evidence,
                 Unit projection) {
        Price(String housing, String type, String group, String deposit, String rent, Evidence evidence) {
            this(housing, type, group, deposit, rent, evidence, null);
        }

        String signature() {
            return compact(group) + ":" + deposit + ":" + rent + (projection == null ? "" : ":" + projection.housingType() + ":" + projection.exclusiveAreaM2().stripTrailingZeros().toPlainString());
        }
    }

    private record SourcePrices(String format, Map<String, List<Price>> byUnit) {
    }

    private OfficialHousingRent() {
    }

    public static List<PricedUnit> enrich(List<Unit> units, List<Source> sources, String checkedAt) {
        var parsed = sources.stream().filter(OfficialHousingRent::trusted).limit(50)
                .map(source -> read(source, units, checkedAt)).toList();
        var result = new ArrayList<PricedUnit>();
        for (var unit : units) {
            if (unit.deposit() != null && unit.monthlyRent() != null) {
                result.add(new PricedUnit(unit, null));
                continue;
            }
            var matches = parsed.stream().filter(s -> s.byUnit().containsKey(unit.id())).toList();
            var pdf = matches.stream().filter(s -> s.format().equals("pdf")).findFirst();
            boolean variants = pdf.isPresent() && matches.stream().anyMatch(s -> s.format().equals("hwpx"));
            if (!variants || matches.stream().map(s -> signatures(s.byUnit().get(unit.id()))).distinct().count() != 1) {
                result.add(new PricedUnit(unit, null));
                continue;
            }
            if (pdf.orElseThrow().byUnit().get(unit.id()).stream().anyMatch(price ->
                    unit.deposit() != null && !unit.deposit().equals(price.deposit())
                            || unit.monthlyRent() != null && !unit.monthlyRent().equals(price.rent()))) {
                result.add(new PricedUnit(unit, null));
                continue;
            }
            for (var price : pdf.orElseThrow().byUnit().get(unit.id())) {
                var base = price.projection() == null ? unit : price.projection();
                String group = price.group().replaceAll("\\s+", " ").strip().replaceAll("\\s+\\(", "(");
                String id = base.id() + "-" + Integer.toUnsignedString(compact(group).hashCode(), 36);
                var value = new Unit(id, base.housingName(), base.housingType() + " · " + group,
                        base.exclusiveAreaM2(), price.deposit(), price.rent(), base.floorPlanFileId());
                result.add(new PricedUnit(value, price.evidence()));
            }
        }
        return List.copyOf(result);
    }

    private static Set<String> signatures(List<Price> prices) {
        return prices.stream().map(Price::signature).collect(java.util.stream.Collectors.toSet());
    }

    private static boolean trusted(Source source) {
        return source != null && source.label() != null && source.label().toLowerCase(Locale.ROOT).matches(".*\\.(?:pdf|hwpx)$")
                && "EXTRACTED".equals(source.status()) && source.sha256() != null && source.sha256().matches("[0-9a-f]{64}")
                && source.url() != null && source.url().matches("https://apply\\.lh\\.or\\.kr/lhapply/lhFile\\.do\\?fileid=[0-9]{1,20}")
                && source.context().size() <= 200;
    }

    private static SourcePrices read(Source source, List<Unit> units, String checkedAt) {
        List<Plan> plans = new ArrayList<>();
        List<Price> prices = new ArrayList<>();
        int scanned = 0;
        for (var part : source.context()) {
            scanned += part.text().length();
            if (scanned > 2_000_000) return new SourcePrices("", Map.of());
            var reading = DocumentContextReader.read(source, part);
            if (!reading.valid()) continue;
            for (var table : reading.tables()) {
                if (table.rows() < 4 || table.rows() > 100 || table.columns() < 4 || table.columns() > 20) continue;
                var grid = table.grid();
                if (grid == null || reading.segments().stream().anyMatch(s -> s.start() >= table.start() && s.end() <= table.end()
                        && s.context() != null && !s.context().regions().isEmpty())) continue;
                String[][] values = new String[grid.length][grid[0].length];
                for (int r = 0; r < grid.length; r++)
                    for (int c = 0; c < grid[r].length; c++)
                        values[r][c] = reading.text(part.text(), grid[r][c].start(), grid[r][c].end()).strip();
                if (!compact(values[0][0]).equals("단지명") || !compact(values[0][1]).equals("공급형별(㎡)")) continue;
                if (grid[0][0].position().rowSpan() != 3 || grid[0][1].position().rowSpan() != 3) continue;
                planRows(values, grid, plans);
                String label = part.location().matches("공고문 [0-9]+쪽") ? part.location() + " · 임대조건" : source.label() + " · 임대조건";
                String evidenceUrl = source.url();
                if (part.location().matches("공고문 [0-9]+쪽"))
                    evidenceUrl += "#page=" + part.location().replaceAll("[^0-9]", "") + "&sha256=" + source.sha256();
                priceRows(values, grid, new Evidence(label, evidenceUrl, checkedAt), prices);
            }
        }
        Map<String, List<Price>> byUnit = new HashMap<>();
        for (var unit : units) {
            var scope = plans.stream().filter(p -> normalizedName(p.housing()).equals(normalizedName(unit.housingName()))
                    && p.area().compareTo(unit.exclusiveAreaM2()) == 0
                    && typeApplies(p.type(), unit.housingType())).distinct().toList();
            if (scope.size() != 1) continue;
            var plan = scope.get(0);
            var matching = prices.stream().filter(p -> normalizedName(p.housing()).equals(normalizedName(plan.housing()))
                    && p.type().equals(plan.type())).toList();
            if (matching.isEmpty() || matching.stream().map(p -> compact(p.group())).distinct().count() != matching.size())
                continue;
            byUnit.put(unit.id(), matching);
        }
        Set<String> ambiguous = new HashSet<>();
        for (var rows : List.of(OfficialHappyHousingRent.read(source, units, checkedAt), OfficialSingleHousingRent.read(source, units, checkedAt))) {
            for (var entry : rows.entrySet()) {
                if (ambiguous.contains(entry.getKey())) continue;
                if (byUnit.containsKey(entry.getKey())) {
                    byUnit.remove(entry.getKey());
                    ambiguous.add(entry.getKey());
                } else byUnit.put(entry.getKey(), entry.getValue());
            }
        }
        return new SourcePrices(source.label().toLowerCase(Locale.ROOT).endsWith(".pdf") ? "pdf" : "hwpx", byUnit);
    }

    private static void planRows(String[][] values, BoundedCell[][] grid, List<Plan> plans) {
        int areaColumn = -1;
        for (int col = 2; col < values[0].length; col++) {
            if (compact(values[0][col]).equals("세대별계약면적(㎡)") && compact(values[1][col]).equals("전용")) {
                if (areaColumn >= 0) return;
                areaColumn = col;
            }
        }
        if (areaColumn < 0) return;
        for (int row = 3; row < values.length; row++) {
            String area = compact(values[row][areaColumn]), type = compact(values[row][1]);
            if (!area.matches("[0-9]{1,3}(?:\\.[0-9]{1,4})?") || !type.matches("[0-9]{1,3}[A-Z]?")
                    || grid[row][areaColumn].position().rowSpan() != 1 || grid[row][areaColumn].position().columnSpan() != 1)
                continue;
            plans.add(new Plan(values[row][0], type, new BigDecimal(area)));
        }
    }

    private static void priceRows(String[][] values, BoundedCell[][] grid, Evidence evidence, List<Price> prices) {
        // Each price group has total deposit, initial payment, balance and monthly rent.
        if ((values[0].length - 2) % 4 != 0) return;
        List<Price> found = new ArrayList<>();
        for (int col = 2; col < values[0].length; col += 4) {
            String group = values[0][col];
            if (group.isBlank() || group.length() > 160 || grid[0][col].position().columnSpan() != 4
                    || !compact(values[1][col]).equals("임대보증금(원)")
                    || !compact(values[1][col + 3]).equals("월임대료(원)")
                    || !compact(values[2][col]).equals("계")
                    || !compact(values[2][col + 1]).equals("계약금(계약시)")
                    || !compact(values[2][col + 2]).equals("잔금(입주시)")) return;
            for (int row = 3; row < values.length; row++) {
                String type = compact(values[row][1]);
                if (!type.matches("[0-9]{1,3}[A-Z]?")) return;
                var amounts = new ArrayList<String>();
                for (int c = col; c < col + 4; c++) {
                    if (grid[row][c].position().rowSpan() != 1 || grid[row][c].position().columnSpan() != 1) return;
                    String value = compact(values[row][c]);
                    if (!value.matches("(?:[0-9]{1,12}|[0-9]{1,3}(?:,[0-9]{3}){1,3})")) return;
                    amounts.add(value.replace(",", ""));
                }
                if (Long.parseLong(amounts.get(0)) != Long.parseLong(amounts.get(1)) + Long.parseLong(amounts.get(2)))
                    return;
                found.add(new Price(values[row][0], type, group, amounts.get(0), amounts.get(3), evidence));
            }
        }
        prices.addAll(found);
    }

    private static boolean typeApplies(String supplyType, String housingType) {
        return compact(housingType).matches(java.util.regex.Pattern.quote(supplyType) + "(?:형)?(?:\\([^)]*\\))?");
    }

    private static String normalizedName(String name) {
        return compact(name).replace("LH천년나무", "").replace("단지", "").replace("영구임대", "");
    }

    private static String compact(String text) {
        return text.replaceAll("\\s+", "").replace("\u00a0", "").replace('․', '·');
    }
}
