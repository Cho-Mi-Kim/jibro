package org.jibro.member;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.*;

import org.jibro.auth.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = "JIBRO_REMINDER_INITIAL_MS=3600000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class RegionPreferenceIntegrationTest {
    @Autowired
    AuthService auth;
    @Autowired
    RegionPreferenceService regions;
    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate db;
    @MockitoSpyBean
    AlertRepository alerts;

    private AuthService.Tokens member() {
        String email = UUID.randomUUID() + "@example.invalid";
        auth.signup("지역 알림 검증", email, "region-preference-password");
        return auth.login(email, "region-preference-password");
    }

    @Test
    void onboardingSavesBothPreferencesWithoutEnablingExternalChannelsAndRetryKeepsBaseline() throws Exception {
        var member = member();
        UUID id = UUID.fromString(member.user().id());
        for (int retry = 0; retry < 2; retry++) {
            var before = alerts.regionalSubscription(id);
            mvc.perform(put("/api/v1/member/regions").with(csrf()).header("Authorization", "Bearer " + member.accessToken())
                            .contentType("application/json").content("{\"regions\":[\"경기도\"],\"enableNewNoticeAlerts\":true}"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.regionPromptPending").value(false))
                    .andExpect(jsonPath("$.preferredRegions[0]").value("경기"));
            assertEquals(new AlertRepository.Preferences(true, 3, true), alerts.findPreferences(id).orElseThrow());
            assertEquals(false, db.queryForObject("SELECT email_enabled FROM alert_preferences WHERE user_id=?", Boolean.class, id));
            assertEquals(0, db.queryForObject("SELECT count(*) FROM push_device WHERE user_id=?", Integer.class, id));
            if (before.isPresent())
                assertEquals(before.get().since(), alerts.regionalSubscription(id).orElseThrow().since());
        }
    }

    @Test
    void regionOnlyAndSkippedOnboardingDoNotChangeConsentOrExistingReminderSettings() {
        var member = member();
        UUID id = UUID.fromString(member.user().id());
        regions.save(id, List.of("서울"), false);
        assertTrue(alerts.findPreferences(id).isEmpty());
        alerts.savePreferences(id, false, 7, false);
        regions.save(id, List.of("경기"), true);
        assertEquals(new AlertRepository.Preferences(true, 7, false), alerts.findPreferences(id).orElseThrow());
        regions.save(id, List.of(), false);
        assertTrue(alerts.findPreferences(id).orElseThrow().enabled());
    }

    @Test
    void invalidRegionsDoNotDismissPromptOrEnableNotificationsAndOwnersAreIsolated() throws Exception {
        var member = member();
        var other = member();
        for (String selected : List.of("[]", "[\"없는지역\"]")) {
            mvc.perform(put("/api/v1/member/regions").with(csrf()).header("Authorization", "Bearer " + member.accessToken())
                            .contentType("application/json").content("{\"regions\":" + selected + ",\"enableNewNoticeAlerts\":true}"))
                    .andExpect(status().isBadRequest());
        }
        assertTrue(auth.user(member.user().id()).regionPromptPending());
        assertTrue(alerts.findPreferences(UUID.fromString(member.user().id())).isEmpty());
        regions.save(UUID.fromString(member.user().id()), List.of("서울"), true);
        assertTrue(auth.user(other.user().id()).regionPromptPending());
        assertTrue(alerts.findPreferences(UUID.fromString(other.user().id())).isEmpty());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void failedNotificationWriteRollsBackRegionAndPromptChanges() {
        String email = UUID.randomUUID() + "@example.invalid";
        auth.signup("저장 실패 검증", email, "region-preference-password");
        UUID id = db.queryForObject("SELECT id FROM app_user WHERE email=?", UUID.class, email);
        try {
            doThrow(new DataAccessResourceFailureException("simulated notification write failure")).when(alerts).enable(id);
            assertThrows(DataAccessResourceFailureException.class, () -> regions.save(id, List.of("경기"), true));
            assertTrue(auth.user(id.toString()).regionPromptPending());
            assertTrue(auth.user(id.toString()).preferredRegions().isEmpty());
            assertTrue(alerts.findPreferences(id).isEmpty());
        } finally {
            db.update("DELETE FROM app_user WHERE id=?", id);
        }
    }
}
