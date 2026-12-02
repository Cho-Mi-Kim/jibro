package org.jibro.collection.station;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.Instant;
import java.util.*;

import org.jibro.collection.attachments.AttachmentFingerprintClient;
import org.jibro.notice.station.StationAccessRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class StationAccessTest {
    private final JsonMapper json = JsonMapper.builder().build();
    private static final String URL = "https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021145&ccrCnntSysDsCd=03&uppAisTpCd=06&aisTpCd=10&mi=1026";
    private static final String HTML = """
            <form id="wrtancViewForm"><input name="panId" value="2015122300021145"></form>
            <section><h4>문의처</h4><li>소재지 : 서울특별시 마포구 다른로 99</li></section>
            <div id="wrtancSbdTab0"><h4>서울가좌역 행복주택</h4>
            <li>소재지 : 서울특별시 마포구 성암로 28(성산동,가좌행복주택) 일원 서울가좌 행복주택</li></div>
            <div id="wrtancSbdTab1"><h4>서울휘경 행복주택</h4>
            <li>소재지 : 서울특별시 동대문구 장안벚꽃로 317(휘경동)</li></div>
            """;

    @Test
    void onlyActualSupplyAddressesAndMatchingOfficialIdentityAreAccepted() {
        var result = OfficialHousingLocations.read(HTML, URL);
        assertEquals(2, result.size());
        assertEquals("서울특별시 마포구 성암로 28", result.get(0).roadAddress());
        assertThrows(IllegalArgumentException.class, () -> OfficialHousingLocations.read(HTML.replace("21145", "21146"), URL));
        assertTrue(OfficialHousingLocations.read(HTML.replace("소재지 :", "문의처 :"), URL).isEmpty());
    }

    @Test
    void ExactRoadAndNumberAreRequiredAndCentrePointIsNeverUsed() {
        String body = """
                {"searchPoiInfo":{"pois":{"poi":[{"newAddressList":{"newAddress":[
                {"fullAddressRoad":"서울 마포구 성암로 28","frontLat":"37.56892497","frontLon":"126.91336022",
                "centerLat":"37.57","centerLon":"126.91"}]}}]}}}
                """;
        assertTrue(TmapWalkingClient.matchingAddress(json.readTree(body), "서울특별시 마포구 성암로 28").isPresent());
        assertTrue(TmapWalkingClient.matchingAddress(json.readTree(body), "서울특별시 마포구 성암로 280").isEmpty());
        assertTrue(TmapWalkingClient.matchingAddress(json.readTree(body.replace("frontLat", "missingLat")), "서울특별시 마포구 성암로 28").isEmpty());
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 0, 1000, 1001, 2000})
    void InvalidOrOneKilometreRoutesNeverReceiveBadge(int meters) {
        assertTrue(TmapWalkingClient.route(route(meters), new TmapWalkingClient.Point(37.5689, 126.9133), new TmapWalkingClient.Point(37.5685, 126.9143)).isEmpty());
    }

    @Test
    void DistanceComesFromPedestrianRouteNotStraightLineAndRequiresPath() {
        var start = new TmapWalkingClient.Point(37.5689, 126.9133);
        var end = new TmapWalkingClient.Point(37.5685, 126.9143);
        assertEquals(999, TmapWalkingClient.route(route(999), start, end).orElseThrow().meters());
        assertTrue(TmapWalkingClient.route(json.readTree("{\"features\":[]}"), start, end).isEmpty());
        assertTrue(TmapWalkingClient.route(route(20), start, end).isEmpty());
    }

    private tools.jackson.databind.JsonNode route(int meters) {
        return json.readTree("{\"type\":\"FeatureCollection\",\"features\":[{\"properties\":{\"totalDistance\":" + meters + ",\"totalTime\":200},\"geometry\":{\"type\":\"LineString\"}}]}");
    }

    @Test
    void MultiHousingNoticeKeepsOnlyConfirmedHousingAndNeverTreatsMissingAddressAsNear() throws Exception {
        var store = mock(StationAccessRepository.class);
        var official = mock(AttachmentFingerprintClient.class);
        var tmap = mock(TmapWalkingClient.class);
        var job = new StationAccessRepository.Job(UUID.randomUUID(), URL, "hash", UUID.randomUUID());
        when(official.html(URL)).thenReturn(HTML);
        var locations = OfficialHousingLocations.read(HTML, URL);
        var point = new TmapWalkingClient.Point(37.5689, 126.9133);
        var station = new TmapWalkingClient.Station("가좌역", new TmapWalkingClient.Point(37.5685, 126.9143));
        when(tmap.housing(locations.get(0))).thenReturn(Optional.of(point));
        when(tmap.housing(locations.get(1))).thenReturn(Optional.empty());
        when(tmap.stations(point)).thenReturn(List.of(station));
        when(tmap.walk(point, station)).thenReturn(Optional.of(new TmapWalkingClient.Route(150, 120)));
        var collector = new StationAccessCollector(store, official, tmap);
        collector.refresh(job);
        verify(store).finish(eq(job), argThat(rows -> rows.size() == 1 && rows.get(0).housingName().equals("서울가좌역 행복주택")
                && rows.get(0).expiresAt().equals(rows.get(0).checkedAt().plusSeconds(23 * 3600))), any(Instant.class), eq("CONFIRMED"));
        collector.close();
    }

    @Test
    void FailedProviderDoesNotPublishAnUnverifiedOrEmptyReplacement() throws Exception {
        var store = mock(StationAccessRepository.class);
        var official = mock(AttachmentFingerprintClient.class);
        var tmap = mock(TmapWalkingClient.class);
        var job = new StationAccessRepository.Job(UUID.randomUUID(), URL, "hash", UUID.randomUUID());
        when(official.html(URL)).thenReturn(HTML);
        when(tmap.housing(any())).thenThrow(new TmapWalkingClient.QuotaExceeded());
        var collector = new StationAccessCollector(store, official, tmap);
        collector.refresh(job);
        verify(store).failed(job, "DAILY_LIMIT");
        verify(store, never()).finish(any(), any(), any(), any());
        collector.close();
    }
}
