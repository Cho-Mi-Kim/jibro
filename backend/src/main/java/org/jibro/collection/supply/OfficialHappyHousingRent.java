package org.jibro.collection.supply;

import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Pattern;

import org.jibro.collection.extraction.ExtractionModels.Source;
import org.jibro.collection.review.local.DocumentContextReader;
import org.jibro.collection.review.local.DocumentContextReader.BoundedCell;
import org.jibro.collection.supply.OfficialHousingRent.Price;
import org.jibro.collection.supply.OfficialHousingSupply.Unit;
import org.jibro.notice.HousingModels.Evidence;

/**
 * Happy-housing row groups: basic prices only, with explicit unit, area and applicant scope.
 */
final class OfficialHappyHousingRent {
    private static final List<String> AUDIENCES = List.of("대학생", "청년", "신혼부부", "한부모가족", "고령자", "주거급여수급자", "산업단지근로자", "통합공임일반");
    private static final Pattern ALIAS = Pattern.compile("^([가-힣][가-힣0-9]*?)([0-9]+)단지\\(([A-Z]-?[0-9]+)BL\\)$");

    private record Plan(String housing, String type, BigDecimal area, String audience) {
    }

    private record Rent(String housing, List<String> types, String audience, String deposit, String monthly,
                        Evidence evidence) {
        String signature() {
            return deposit + ":" + monthly;
        }
    }

    private OfficialHappyHousingRent() {
    }

    static Map<String, List<Price>> read(Source source, List<Unit> units, String checkedAt) {
        var plans = new ArrayList<Plan>();
        var rents = new ArrayList<Rent>();
        Map<String, Set<String>> aliases = new HashMap<>();
        int scanned = 0;
        for (var part : source.context()) {
            scanned += part.text().length();
            if (scanned > 2_000_000) return Map.of();
            var reading = DocumentContextReader.read(source, part);
            if (!reading.valid()) continue;
            for (var table : reading.tables()) {
                if (table.rows() > 100 || table.columns() > 20) continue;
                var grid = table.grid();
                if (grid == null || reading.segments().stream().anyMatch(s -> s.start() >= table.start() && s.end() <= table.end()
                        && s.context() != null && !s.context().regions().isEmpty())) continue;
                String[][] values = new String[grid.length][grid[0].length];
                for (int r = 0; r < grid.length; r++)
                    for (int c = 0; c < grid[r].length; c++) {
                        values[r][c] = reading.text(part.text(), grid[r][c].start(), grid[r][c].end()).strip();
                        var alias = ALIAS.matcher(compact(values[r][c]));
                        if (alias.matches())
                            aliases.computeIfAbsent(normalName(alias.group(1) + alias.group(3) + "BL"), unused -> new HashSet<>())
                                    .add(normalName(alias.group(1) + alias.group(2) + "단지"));
                    }
                if (grid.length < 4 || grid[0].length < 7 || !compact(values[0][0]).equals("단지")
                        || !compact(values[0][1]).equals("공급형별") || !compact(values[0][2]).equals("공급대상(계층)")) continue;
                if (grid[0][0].position().rowSpan() != 3 || grid[0][1].position().rowSpan() != 3 || grid[0][2].position().rowSpan() != 3)
                    continue;
                planRows(values, grid, plans);
                String label = part.location().matches("공고문 [0-9]+쪽") ? part.location() + " · 임대조건" : source.label() + " · 임대조건";
                String url = source.url();
                if (part.location().matches("공고문 [0-9]+쪽"))
                    url += "#page=" + part.location().replaceAll("[^0-9]", "") + "&sha256=" + source.sha256();
                rentRows(values, grid, new Evidence(label, url, checkedAt), rents);
            }
        }
        Map<String, List<Price>> result = new HashMap<>();
        for (var unit : units) {
            String name = normalName(unit.housingName());
            var names = aliases.getOrDefault(name, Set.of(name));
            if (names.size() != 1) continue;
            String canonical = names.iterator().next();
            String typeText = unit.housingType().split("\\(", 2)[0];
            var types = types(typeText);
            if (types.isEmpty()) continue;
            var selectedPlans = plans.stream().filter(p -> normalName(p.housing()).equals(canonical) && types.contains(p.type())).distinct().toList();
            if (selectedPlans.size() != types.size() || selectedPlans.stream().noneMatch(p -> p.area().compareTo(unit.exclusiveAreaM2()) == 0))
                continue;
            if (types.size() == 1 && selectedPlans.get(0).area().compareTo(unit.exclusiveAreaM2()) != 0) continue;
            List<Price> prices = new ArrayList<>();
            for (var plan : selectedPlans) {
                var candidates = rents.stream().filter(r -> normalName(r.housing()).equals(canonical) && r.types().contains(plan.type())).toList();
                Map<String, List<Rent>> groups = new LinkedHashMap<>();
                for (var rent : candidates) {
                    String group = audienceIntersection(rent.audience(), unit.housingType(), plan.audience());
                    if (group != null) groups.computeIfAbsent(group, unused -> new ArrayList<>()).add(rent);
                }
                for (var entry : groups.entrySet()) {
                    if (entry.getValue().stream().map(Rent::signature).distinct().count() != 1) continue;
                    var rent = entry.getValue().get(0);
                    String image = types.size() == 1 || plan.type().equals(unit.floorPlanType()) ? unit.floorPlanFileId() : null;
                    String targetId = types.size() == 1 ? unit.id() : unit.id() + "-" + plan.type();
                    var projection = new Unit(targetId, unit.housingName(), plan.type(), plan.area(), null, null, image);
                    prices.add(new Price(plan.housing(), plan.type(), entry.getKey(), rent.deposit(), rent.monthly(), rent.evidence(), projection));
                }
            }
            if (!prices.isEmpty()) result.put(unit.id(), prices);
        }
        return result;
    }

    private static void planRows(String[][] values, BoundedCell[][] grid, List<Plan> plans) {
        int areaColumn = -1;
        for (int c = 3; c < values[0].length; c++) {
            if (compact(values[0][c]).equals("세대당계약면적(㎡)") && compact(values[1][c]).equals("주거전용")) {
                if (areaColumn >= 0) return;
                areaColumn = c;
            }
        }
        if (areaColumn < 0) return;
        for (int row = 3; row < values.length; row++) {
            var types = types(values[row][1]);
            var areas = compact(values[row][areaColumn]).split("/");
            if (types.isEmpty() || types.size() != areas.length || grid[row][areaColumn].position().columnSpan() != 1)
                continue;
            for (int i = 0; i < types.size(); i++) {
                if (!areas[i].matches("[0-9]{1,3}(?:\\.[0-9]{1,4})?")) continue;
                var area = new BigDecimal(areas[i]);
                if (area.signum() <= 0) continue;
                plans.add(new Plan(values[row][0], types.get(i), area, values[row][2]));
            }
        }
    }

    private static void rentRows(String[][] values, BoundedCell[][] grid, Evidence evidence, List<Rent> rents) {
        if (!compact(values[0][3]).equals("임대조건") || grid[0][3].position().columnSpan() != 4
                || !compact(values[1][3]).equals("임대보증금(천원)") || !compact(values[1][6]).equals("월임대료(원)")
                || !compact(values[2][3]).equals("계") || !compact(values[2][4]).equals("계약금") || !compact(values[2][5]).equals("잔금"))
            return;
        for (int row = 3; row < values.length; row++) {
            var types = types(values[row][1]);
            if (types.isEmpty()) continue;
            var amounts = new ArrayList<Long>();
            for (int col = 3; col <= 6; col++) {
                String value = compact(values[row][col]);
                if (grid[row][col].position().columnSpan() != 1 || !value.matches("(?:[0-9]{1,10}|[0-9]{1,3}(?:,[0-9]{3}){1,3})"))
                    break;
                amounts.add(Long.parseLong(value.replace(",", "")));
            }
            if (amounts.size() != 4 || amounts.get(0) != amounts.get(1) + amounts.get(2)) continue;
            rents.add(new Rent(values[row][0], types, values[row][2], Long.toString(amounts.get(0) * 1000), Long.toString(amounts.get(3)), evidence));
        }
    }

    private static List<String> types(String text) {
        String value = compact(text);
        if (!value.matches("[0-9]{1,3}[A-Z]?(?:[,/](?:[0-9]{1,3})?[A-Z]?)*")) return List.of();
        String[] tokens = value.split("[,/]");
        List<String> result = new ArrayList<>();
        String number = "";
        for (var token : tokens) {
            if (token.matches("[0-9]{1,3}[A-Z]?")) number = token.replaceAll("[A-Z]", "");
            else if (token.matches("[A-Z]") && !number.isEmpty()) token = number + token;
            else return List.of();
            if (result.contains(token)) return List.of();
            result.add(token);
        }
        return result;
    }

    static String audienceIntersection(String source, String htmlType, String planAudience) {
        String group = audienceText(source);
        String htmlScope = audienceText(htmlType);
        if (htmlScope.contains("(") && !unrecognizedAudience(htmlScope.substring(htmlScope.indexOf('('))).isEmpty())
            return null;
        Set<String> allowed = new LinkedHashSet<>(AUDIENCES.stream().filter(htmlScope::contains).toList());
        if (allowed.isEmpty()) allowed.addAll(AUDIENCES.stream().filter(audienceText(planAudience)::contains).toList());
        if (allowed.isEmpty()) return null;
        if (htmlScope.contains("주거약자") != group.contains("주거약자")) return null;
        List<String> retained = new ArrayList<>();
        for (String audience : AUDIENCES) {
            if (!allowed.contains(audience) || !group.contains(audience)) continue;
            String income = "";
            if (audience.equals("청년")) {
                if (group.contains("소득無") || group.contains("소득없음")) income = "소득 없음";
                else if (group.contains("소득有") || group.contains("소득있음")) income = "소득 있음";
                String scope = htmlScope;
                if ((scope.contains("소득無") || scope.contains("소득없음")) && !income.equals("소득 없음")) continue;
                if ((scope.contains("소득有") || scope.contains("소득있음")) && !income.equals("소득 있음")) continue;
            }
            retained.add(audience + (income.isEmpty() ? "" : "(" + income + ")"));
        }
        if (retained.isEmpty()) return null;
        if (!unrecognizedAudience(group).isEmpty()) return null;
        return String.join(" · ", retained) + (group.contains("주거약자") ? "(주거약자)" : "");
    }

    private static String unrecognizedAudience(String value) {
        for (String audience : AUDIENCES) value = value.replace(audience, "");
        return value.replaceAll("소득[無有]|소득없음|소득있음|주거약자|[(),·ㆍ]", "");
    }

    private static String audienceText(String value) {
        return compact(value).replace("산단근로자", "산업단지근로자").replace("통합일반", "통합공임일반").replace("주거약자용", "주거약자");
    }

    private static String normalName(String value) {
        return compact(value).replace("행복주택", "").replace("단지", "").replace("블록", "BL").replace("-", "");
    }

    private static String compact(String value) {
        return value.replaceAll("\\s+", "").replace("\u00a0", "").replace('․', '·');
    }
}
