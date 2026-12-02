package org.jibro.collection.supply;

import java.math.BigDecimal;
import java.util.*;

import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.review.local.DocumentContextReader;
import org.jibro.collection.review.local.DocumentContextReader.BoundedCell;
import org.jibro.collection.supply.OfficialHousingRent.Price;
import org.jibro.collection.supply.OfficialHousingSupply.Unit;
import org.jibro.notice.HousingModels.Evidence;

/**
 * A single named complex's combined type/area/applicant/basic-rent table.
 */
final class OfficialSingleHousingRent {
    private OfficialSingleHousingRent() {
    }

    static Map<String, List<Price>> read(Source source, List<Unit> units, String checkedAt) {
        var names = units.stream().map(u -> compact(u.housingName())).distinct().toList();
        if (names.size() != 1 || source.context().isEmpty() || !compact(source.label()).startsWith(names.get(0))
                || !source.label().contains("모집공고")) return Map.of();
        var first = source.context().get(0);
        var titleReading = DocumentContextReader.read(source, first);
        if (!titleReading.valid() || !compact(titleReading.text(first.text(), 0, Math.min(first.text().length(), 3000))).startsWith(names.get(0) + "입주자모집"))
            return Map.of();
        Map<String, Map<String, List<Price>>> found = new HashMap<>();
        int scanned = 0;
        for (var part : source.context()) {
            scanned += part.text().length();
            if (scanned > 2_000_000) return Map.of();
            var reading = DocumentContextReader.read(source, part);
            if (!reading.valid()) continue;
            for (var table : reading.tables()) {
                if (table.rows() < 4 || table.rows() > 100 || table.columns() < 13 || table.columns() > 20) continue;
                var grid = table.grid();
                if (grid == null || reading.segments().stream().anyMatch(s -> s.start() >= table.start() && s.end() <= table.end()
                        && s.context() != null && !s.context().regions().isEmpty())) continue;
                String[][] values = new String[grid.length][grid[0].length];
                for (int r = 0; r < grid.length; r++)
                    for (int c = 0; c < grid[r].length; c++)
                        values[r][c] = compact(reading.text(part.text(), grid[r][c].start(), grid[r][c].end()));
                int header = headerRows(values, grid);
                if (header == 0) continue;
                String label = part.location().matches("공고문 [0-9]+쪽") ? part.location() + " · 임대조건" : source.label() + " · 임대조건";
                String url = source.url();
                if (part.location().matches("공고문 [0-9]+쪽"))
                    url += "#page=" + part.location().replaceAll("[^0-9]", "") + "&sha256=" + source.sha256();
                var evidence = new Evidence(label, url, checkedAt);
                for (int row = header; row < grid.length; row++) {
                    String type = values[row][0];
                    if (!type.matches("[0-9]{1,3}[A-Z]?(?:\\((?:빌트인|주거약자)\\))?")) continue;
                    String physical = type.replaceFirst("\\(.*$", "");
                    String areaText = values[row][4];
                    if (!areaText.matches("[0-9]{1,3}(?:\\.[0-9]{1,4})?")) continue;
                    var area = new BigDecimal(areaText);
                    if (area.signum() <= 0) continue;
                    String audience = values[row][1];
                    if (!grid[row][1].equals(grid[row][2])) {
                        if (!audience.equals("청년") || !Set.of("소득無", "소득有").contains(values[row][2])) continue;
                        audience += "(" + values[row][2] + ")";
                    }
                    if (type.contains("주거약자") != audience.contains("주거약자")) continue;
                    var money = amounts(values[row], grid[row]);
                    if (money.isEmpty()) continue;
                    for (var unit : units) {
                        if (!compact(unit.housingType()).split("\\(", 2)[0].equals(physical) || unit.exclusiveAreaM2().compareTo(area) != 0)
                            continue;
                        String scope = compact(unit.housingType());
                        // LH's displayed vulnerable-elderly shorthand is accepted only after this exact
                        // physical type/area is explicitly the accessible elderly unit in both documents.
                        if (type.contains("주거약자") && scope.endsWith("(고령자-주거취약)"))
                            scope = physical + "(고령자,주거약자)";
                        if (scope.contains("주거취약")) continue;
                        if (!scope.contains("(")) continue;
                        String group = OfficialHappyHousingRent.audienceIntersection(audience, scope, "");
                        if (group == null) continue;
                        var projection = new Unit(unit.id(), unit.housingName(), type, area, null, null, unit.floorPlanFileId());
                        var price = new Price(unit.housingName(), physical, group, money.get(0), money.get(1), evidence, projection);
                        found.computeIfAbsent(unit.id(), unused -> new LinkedHashMap<>()).computeIfAbsent(group, unused -> new ArrayList<>()).add(price);
                    }
                }
            }
        }
        Map<String, List<Price>> result = new HashMap<>();
        found.forEach((id, groups) -> {
            var prices = new ArrayList<Price>();
            groups.forEach((group, candidates) -> {
                if (candidates.stream().map(Price::signature).distinct().count() == 1) prices.add(candidates.get(0));
            });
            if (!prices.isEmpty()) result.put(id, prices);
        });
        return result;
    }

    private static int headerRows(String[][] values, BoundedCell[][] grid) {
        int rows = grid[0][0].position().rowSpan();
        if (rows < 3 || rows > 4 || values.length <= rows || !values[0][0].equals("공급형별")
                || !values[0][1].equals("공급대상") || grid[0][1].position().columnSpan() != 2
                || !values[0][4].equals("세대당계약면적(㎡)") || grid[0][4].position().columnSpan() != 5
                || !values[1][4].equals("주거전용") || !values[0][9].equals("임대조건") || grid[0][9].position().columnSpan() != 4
                || !values[1][9].equals("임대보증금(천원)") || grid[1][9].position().columnSpan() != 3
                || !values[1][12].equals("월임대료(원)") || !values[rows - 1][9].equals("계")
                || !values[rows - 1][10].equals("계약금") || !values[rows - 1][11].equals("잔금")) return 0;
        return rows;
    }

    private static List<String> amounts(String[] row, BoundedCell[] grid) {
        List<Long> values = new ArrayList<>();
        for (int col = 9; col <= 12; col++) {
            if (grid[col].position().columnSpan() != 1 || !row[col].matches("(?:[0-9]{1,10}|[0-9]{1,3}(?:,[0-9]{3}){1,3})"))
                return List.of();
            values.add(Long.parseLong(row[col].replace(",", "")));
        }
        if (values.get(0) != values.get(1) + values.get(2)) return List.of();
        return List.of(Long.toString(values.get(0) * 1000), Long.toString(values.get(3)));
    }

    private static String compact(String value) {
        return value.replaceAll("\\s+", "").replace("\u00a0", "").replace('․', '·');
    }
}
