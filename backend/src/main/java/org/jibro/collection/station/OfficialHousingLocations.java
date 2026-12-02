package org.jibro.collection.station;

import java.util.*;
import java.util.regex.Pattern;

import org.jibro.notice.OfficialCorrectionLink;
import org.jsoup.Jsoup;

/**
 * Reads supply blocks only; offices, application desks and applicant addresses are not housing.
 */
final class OfficialHousingLocations {
    record Location(String name, String address, String roadAddress) {
    }

    private static final Pattern ROAD = Pattern.compile("^(.+?\\s+[가-힣0-9·.]+(?:대로|로|길)\\s+\\d+(?:-\\d+)?)(?=\\s|\\(|$)");

    static List<Location> read(String html, String url) {
        var dom = Jsoup.parse(html, url);
        var ids = dom.select("form#wrtancViewForm input[name=panId]");
        if (ids.size() != 1 || !OfficialCorrectionLink.identity(url).panId().equals(ids.first().val()))
            throw new IllegalArgumentException("HOUSING_SOURCE_MISMATCH");
        Map<String, Location> result = new LinkedHashMap<>();
        for (var block : dom.select("div[id^=wrtancSbdTab]")) {
            var title = block.selectFirst("h4");
            if (title == null || title.text().isBlank()) continue;
            for (var li : block.select("li")) {
                String text = li.text();
                if (!text.matches("^소재지\\s*[:：].+")) continue;
                String address = text.replaceFirst("^소재지\\s*[:：]\\s*", "").strip();
                var road = ROAD.matcher(address);
                if (!road.find() || address.length() > 300 || title.text().length() > 200) continue;
                result.putIfAbsent(road.group(1), new Location(title.text(), address, road.group(1)));
            }
        }
        return List.copyOf(result.values());
    }
}
