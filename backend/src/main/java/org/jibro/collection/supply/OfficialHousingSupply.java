package org.jibro.collection.supply;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;

import org.jibro.notice.OfficialCorrectionLink;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Reads only explicitly labelled LH supply rows and their matching official floor-plan metadata.
 */
public final class OfficialHousingSupply {
    private static final int MAX_HTML = 3 * 1024 * 1024;
    private static final Pattern TOKEN = Pattern.compile("(?s)'(?:\\\\.|[^'\\\\])*+'|\"(?:\\\\.|[^\"\\\\])*+\"|`(?:\\\\.|[^`\\\\])*+`|/\\*.*?\\*/|//[^\\r\\n]*");
    private static final Pattern PLANS = Pattern.compile("(?m)^\\s*(?:var|let|const)\\s+wrtancFloorplan\\s*=\\s*JSON\\.parse\\(\\s*('(?:\\\\.|[^'\\\\])*+'|\"(?:\\\\.|[^\"\\\\])*+\")\\s*\\)\\s*;");
    private static final Pattern CURRENT = Pattern.compile("\\b(?:currPanId|currentPanId)\\s*=\\s*(['\"])([0-9]*)\\1");

    public record Unit(String id, String housingName, String housingType, BigDecimal exclusiveAreaM2,
                       String deposit, String monthlyRent, String floorPlanFileId, String floorPlanType) {
        public Unit(String id, String housingName, String housingType, BigDecimal exclusiveAreaM2,
                    String deposit, String monthlyRent, String floorPlanFileId) {
            this(id, housingName, housingType, exclusiveAreaM2, deposit, monthlyRent, floorPlanFileId, null);
        }
    }

    private record FloorPlan(String fileId, String type) {
    }

    public record Result(List<Unit> units) {
        public Result {
            units = List.copyOf(units);
        }
    }

    private OfficialHousingSupply() {
    }

    public static Result read(String html, String url, ObjectMapper json) {
        String panId = OfficialCorrectionLink.identity(url).panId();
        if (html == null || html.length() > MAX_HTML) throw invalid();
        var dom = Jsoup.parse(html, url);
        var ids = dom.select("form#wrtancViewForm input[name=panId]");
        if (ids.size() != 1 || !panId.equals(ids.first().val())) throw invalid();
        String script = commentsRemoved(dom.select("script").stream().map(Element::data).reduce("", (a, b) -> a + "\n" + b));
        var current = CURRENT.matcher(script);
        while (current.find()) if (!current.group(2).isEmpty() && !panId.equals(current.group(2))) throw invalid();
        JsonNode plans = plans(script, json);
        List<Unit> units = new ArrayList<>();
        Set<String> blockIds = new HashSet<>();
        Set<String> unitIds = new HashSet<>();
        for (var block : dom.select("div[id^=wrtancSbdTab]")) {
            String suffix = block.id().substring("wrtancSbdTab".length());
            if (!suffix.matches("[0-9]{1,3}") || !blockIds.add(block.id())) throw invalid();
            var title = block.selectFirst("h4");
            if (title == null || title.text().isBlank() || title.text().length() > 200) continue;
            String housingName = title.text();
            int blockIndex = Integer.parseInt(suffix);
            for (var table : block.select("table")) {
                var headers = table.select("thead > tr");
                if (headers.size() != 1) continue;
                var cells = headers.first().children();
                List<String> labels = cells.stream().map(c -> compact(c.text())).toList();
                int type = uniqueIndex(labels, "주택형"), area = uniqueIndex(labels, "전용면적(㎡)", "전용면적(제곱미터)");
                if (type < 0 || area < 0 || merged(cells)) continue;
                int deposit = uniqueIndex(labels, "임대보증금(원)", "보증금(원)");
                int rent = uniqueIndex(labels, "월임대료(원)");
                for (var row : table.select("tbody > tr")) {
                    var values = row.children();
                    if (values.size() != cells.size() || merged(values)) continue;
                    String housingType = values.get(type).text();
                    BigDecimal squareMeters = area(values.get(area).text());
                    if (housingType.isBlank() || housingType.length() > 160 || squareMeters == null) continue;
                    String identity = housingName + "\n" + housingType + "\n" + squareMeters.toPlainString();
                    String id = "supply-" + UUID.nameUUIDFromBytes(identity.getBytes(StandardCharsets.UTF_8));
                    if (!unitIds.add(id)) throw invalid();
                    var floorPlan = floorPlan(plans, blockIndex, housingType);
                    units.add(new Unit(id, housingName, housingType, squareMeters,
                            deposit < 0 ? null : money(values.get(deposit).text()), rent < 0 ? null : money(values.get(rent).text()),
                            floorPlan == null ? null : floorPlan.fileId(), floorPlan == null ? null : floorPlan.type()));
                    if (units.size() > 200) throw invalid();
                }
            }
        }
        return new Result(units);
    }

    private static int uniqueIndex(List<String> labels, String... candidates) {
        int result = -1;
        for (int i = 0; i < labels.size(); i++)
            if (Arrays.asList(candidates).contains(labels.get(i))) {
                if (result >= 0) return -1;
                result = i;
            }
        return result;
    }

    private static boolean merged(List<Element> cells) {
        return cells.stream().anyMatch(c -> c.hasAttr("rowspan") && !c.attr("rowspan").equals("1")
                || c.hasAttr("colspan") && !c.attr("colspan").equals("1"));
    }

    private static String compact(String text) {
        return text.replaceAll("\\s+", "").replace("\u00a0", "");
    }

    private static BigDecimal area(String value) {
        String number = compact(value);
        if (!number.matches("[0-9]{1,4}(?:\\.[0-9]{1,4})?")) return null;
        var area = new BigDecimal(number);
        return area.signum() > 0 && area.compareTo(new BigDecimal("1000")) <= 0 ? area : null;
    }

    private static String money(String value) {
        String text = compact(value);
        if (!text.matches("(?:[0-9]{1,12}|[0-9]{1,3}(?:,[0-9]{3}){1,3})")) return null;
        return text.replace(",", "");
    }

    private static JsonNode plans(String script, ObjectMapper json) {
        var match = PLANS.matcher(script);
        if (!match.find()) return null;
        String literal = match.group(1);
        if (literal.length() > 1024 * 1024 || match.find()) return null;
        try {
            var value = json.readTree(decodeLiteral(literal));
            return value.isArray() && value.size() <= 200 ? value : null;
        } catch (RuntimeException invalid) {
            return null;
        }
    }

    private static FloorPlan floorPlan(JsonNode plans, int blockIndex, String housingType) {
        if (plans == null || blockIndex >= plans.size() || !plans.get(blockIndex).isArray()) return null;
        var block = plans.get(blockIndex);
        if (block.size() > 200) return null;
        Set<String> complexIds = new HashSet<>();
        Set<FloorPlan> images = new HashSet<>();
        for (var plan : block) {
            String complex = plan.path("sbdLgoNo").asText("");
            if (!complex.isBlank()) complexIds.add(complex);
            if (!housingType.equals(plan.path("htyNna").asText())
                    || !"평면도".equals(plan.path("lsSplInfUplFlDsCdNm").asText())) continue;
            String file = plan.path("cmnAhflSn").asText();
            var type = Pattern.compile("(?i)^평면(?:도)?[_ ]?\\(?([0-9]{1,3}[A-Z]?)\\)?\\.(?:png|jpe?g)$")
                    .matcher(plan.path("cmnAhflNm").asText(""));
            if (file.matches("[0-9]{1,20}"))
                images.add(new FloorPlan(file, type.matches() ? type.group(1).toUpperCase(Locale.ROOT) : null));
        }
        return complexIds.size() <= 1 && images.size() == 1 ? images.iterator().next() : null;
    }

    private static String commentsRemoved(String script) {
        var tokens = TOKEN.matcher(script);
        var output = new StringBuilder();
        while (tokens.find()) tokens.appendReplacement(output, java.util.regex.Matcher.quoteReplacement(
                tokens.group().startsWith("//") || tokens.group().startsWith("/*") ? "\n" : tokens.group()));
        tokens.appendTail(output);
        return output.toString();
    }

    private static String decodeLiteral(String literal) {
        var text = new StringBuilder();
        for (int i = 1; i < literal.length() - 1; i++) {
            char c = literal.charAt(i);
            if (c != '\\') {
                text.append(c);
                continue;
            }
            if (++i >= literal.length() - 1) throw invalid();
            char escaped = literal.charAt(i);
            switch (escaped) {
                case '\\', '\'', '"', '/' -> text.append(escaped);
                case 'n' -> text.append('\n');
                case 'r' -> text.append('\r');
                case 't' -> text.append('\t');
                case 'b' -> text.append('\b');
                case 'f' -> text.append('\f');
                case 'u' -> {
                    if (i + 4 >= literal.length() - 1) throw invalid();
                    text.append((char) Integer.parseInt(literal.substring(i + 1, i + 5), 16));
                    i += 4;
                }
                default -> throw invalid();
            }
        }
        return text.toString();
    }

    private static IllegalArgumentException invalid() {
        return new IllegalArgumentException("HOUSING_SUPPLY_SOURCE_INVALID");
    }
}
