package org.jibro.collection.station;

import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;

import org.jibro.collection.LimitedJsonSubscriber;
import org.jibro.notice.SupplyRegionNames;
import org.jibro.notice.station.StationAccessRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.*;

@Component
public class TmapWalkingClient {
    record Point(double lat, double lon) {
        Point {
            if (!Double.isFinite(lat) || !Double.isFinite(lon) || lat < 33 || lat > 39.5 || lon < 124 || lon > 132)
                throw new IllegalArgumentException("INVALID_ROUTE_POINT");
        }
    }

    record Station(String name, Point point) {
    }

    record Route(int meters, int seconds) {
    }

    static final class QuotaExceeded extends IllegalStateException {
    }

    private final String key;
    private final ObjectMapper json;
    private final StationAccessRepository store;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER).build();
    private final int routeLimit;
    private final int poiLimit;

    public TmapWalkingClient(@Value("${TMAP_APP_KEY:}") String key, ObjectMapper json, StationAccessRepository store,
                             @Value("${TMAP_DAILY_ROUTE_LIMIT:800}") int routeLimit,
                             @Value("${TMAP_DAILY_POI_LIMIT:3000}") int poiLimit) {
        this.key = key;
        this.json = json;
        this.store = store;
        this.routeLimit = Math.max(1, Math.min(900, routeLimit));
        this.poiLimit = Math.max(1, Math.min(18000, poiLimit));
    }

    public boolean configured() {
        return !key.isBlank();
    }

    Optional<Point> housing(OfficialHousingLocations.Location location) throws Exception {
        var data = get("pois", Map.of("searchKeyword", location.roadAddress(), "count", "20", "multiPoint", "Y"));
        return matchingAddress(data, location.roadAddress());
    }

    static Optional<Point> matchingAddress(JsonNode root, String address) {
        Set<Point> matches = new HashSet<>();
        for (var poi : root.path("searchPoiInfo").path("pois").path("poi")) {
            for (var item : poi.path("newAddressList").path("newAddress")) {
                if (!normalizeAddress(address).equals(normalizeAddress(item.path("fullAddressRoad").asText())))
                    continue;
                try {
                    matches.add(new Point(Double.parseDouble(item.path("frontLat").asText()), Double.parseDouble(item.path("frontLon").asText())));
                } catch (IllegalArgumentException ignored) { /* No centre-coordinate fallback. */ }
            }
        }
        return matches.size() == 1 ? matches.stream().findFirst() : Optional.empty();
    }

    static String normalizeAddress(String input) {
        String value = input.strip().replaceAll("\\s+", " ");
        int split = value.indexOf(' ');
        if (split > 0)
            value = SupplyRegionNames.officialNames().getOrDefault(value.substring(0, split), value.substring(0, split)) + value.substring(split);
        return value;
    }

    List<Station> stations(Point housing) throws Exception {
        // Public transport category also covers railway stations; the subway query avoids bus POI crowding.
        Map<String, Station> stations = new LinkedHashMap<>();
        for (String category : List.of("지하철", "교통")) {
            var root = get("pois/search/around", Map.of("centerLon", "" + housing.lon(), "centerLat", "" + housing.lat(),
                    "categories", category, "radius", "2", "count", "200", "multiPoint", "Y", "sort", "distance"));
            for (var poi : root.path("searchPoiInfo").path("pois").path("poi")) {
                String name = poi.path("name").asText();
                if (!name.matches("[^\\r\\n]{1,100}역(?:\\[[^]]{1,80}])?")) continue;
                try {
                    Point point = new Point(Double.parseDouble(poi.path("frontLat").asText()), Double.parseDouble(poi.path("frontLon").asText()));
                    if (distance(housing, point) < 1000) stations.putIfAbsent(name + point, new Station(name, point));
                } catch (IllegalArgumentException ignored) { /* Missing entrance is not a verified route. */ }
            }
        }
        return stations.values().stream().sorted(Comparator.comparingDouble(s -> distance(housing, s.point()))).limit(5).toList();
    }

    Optional<Route> walk(Point start, Station end) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("startX", start.lon());
        body.put("startY", start.lat());
        body.put("endX", end.point().lon());
        body.put("endY", end.point().lat());
        body.put("startName", encode("모집 주택"));
        body.put("endName", encode(end.name()));
        body.put("reqCoordType", "WGS84GEO");
        body.put("resCoordType", "WGS84GEO");
        body.put("searchOption", "10");
        var request = HttpRequest.newBuilder(URI.create("https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1"))
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).header("Content-Type", "application/json");
        return route(send(request, "ROUTE", routeLimit), start, end.point());
    }

    static Optional<Route> route(JsonNode root, Point start, Point end) {
        if (!root.path("type").asText().equals("FeatureCollection")) return Optional.empty();
        var properties = root.path("features").path(0).path("properties");
        double meters = properties.path("totalDistance").asDouble(-1);
        int seconds = properties.path("totalTime").asInt(-1);
        boolean path = false;
        for (var feature : root.path("features"))
            if (feature.path("geometry").path("type").asText().equals("LineString")) path = true;
        if (!path || !Double.isFinite(meters) || meters <= 0 || meters >= 1000 || meters + 20 < distance(start, end) || seconds <= 0)
            return Optional.empty();
        // Do not round a route of 999.5m down to qualify it as 999m.
        if (Math.ceil(meters) >= 1000) return Optional.empty();
        return Optional.of(new Route((int) Math.ceil(meters), seconds));
    }

    private JsonNode get(String endpoint, Map<String, String> params) throws Exception {
        StringBuilder url = new StringBuilder("https://apis.openapi.sk.com/tmap/").append(endpoint).append("?version=1&resCoordType=WGS84GEO");
        params.forEach((k, v) -> url.append('&').append(k).append('=').append(encode(v)));
        return send(HttpRequest.newBuilder(URI.create(url.toString())).GET(), "POI", poiLimit);
    }

    private JsonNode send(HttpRequest.Builder request, String group, int limit) throws Exception {
        if (!configured()) throw new IllegalStateException("TMAP_NOT_CONFIGURED");
        if (!store.reserve(group, limit)) throw new QuotaExceeded();
        var response = http.send(request.timeout(Duration.ofSeconds(15)).header("appKey", key)
                .header("Accept", "application/json").build(), info -> new LimitedJsonSubscriber());
        if (response.statusCode() == 204) return json.createObjectNode();
        if (response.statusCode() != 200) throw new IllegalStateException("TMAP_HTTP_" + response.statusCode());
        return json.readTree(response.body());
    }

    static double distance(Point a, Point b) {
        double dLat = Math.toRadians(b.lat() - a.lat()), dLon = Math.toRadians(b.lon() - a.lon());
        double h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(Math.toRadians(a.lat())) * Math.cos(Math.toRadians(b.lat())) * Math.pow(Math.sin(dLon / 2), 2);
        return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
