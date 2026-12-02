package org.jibro.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class RegionLoginOptionsIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    AuthService auth;

    private String signup() {
        String email = UUID.randomUUID() + "@example.invalid";
        auth.signup("새 회원", email, "options-test-password");
        return email;
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void cookieLifetimeChoiceSurvivesRefreshAndLogout(boolean keep) throws Exception {
        String email = signup();
        var login = mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType("application/json")
                        .content(json.writeValueAsString(Map.of("email", email, "password", "options-test-password", "keepSignedIn", keep))))
                .andExpect(status().isOk()).andReturn().getResponse();
        var cookie = login.getCookie("jibro_refresh");
        assertNotNull(cookie);
        assertEquals(keep ? 604800 : -1, cookie.getMaxAge());
        assertTrue(cookie.isHttpOnly());
        var refreshed = mvc.perform(post("/api/v1/auth/refresh").with(csrf()).cookie(cookie))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("jibro_refresh");
        assertEquals(cookie.getMaxAge(), refreshed.getMaxAge());
        mvc.perform(post("/api/v1/auth/logout").with(csrf()).cookie(refreshed)).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/refresh").with(csrf()).cookie(refreshed)).andExpect(status().isUnauthorized());
    }

    @Test
    void newPasswordAndSocialAccountsPromptOnlyUntilRegionDecisionAndAreIsolated() throws Exception {
        var a = auth.login(signup(), "options-test-password");
        var b = auth.social("google", UUID.randomUUID().toString(), "소셜 회원", UUID.randomUUID() + "@example.invalid", true);
        assertTrue(a.user().regionPromptPending());
        assertTrue(b.user().regionPromptPending());
        mvc.perform(put("/api/v1/member/regions").header("Authorization", "Bearer " + a.accessToken()).with(csrf())
                        .contentType("application/json").content("{\"regions\":[\"대구광역시\",\"경북\",\"대구\"]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.preferredRegions[0]").value("대구"))
                .andExpect(jsonPath("$.preferredRegions[1]").value("경북"))
                .andExpect(jsonPath("$.preferredRegions.length()").value(2)).andExpect(jsonPath("$.regionPromptPending").value(false));
        assertTrue(auth.user(b.user().id()).preferredRegions().isEmpty());
        assertTrue(auth.user(b.user().id()).regionPromptPending());
        assertEquals(List.of("대구", "경북"), auth.refresh(a.refresh()).user().preferredRegions());
        mvc.perform(put("/api/v1/member/regions").header("Authorization", "Bearer " + b.accessToken()).with(csrf())
                        .contentType("application/json").content("{\"regions\":[]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.preferredRegions").isEmpty()).andExpect(jsonPath("$.regionPromptPending").value(false));
    }

    @Test
    void rejectsInvalidRegionsAndAnonymousWrites() throws Exception {
        var member = auth.login(signup(), "options-test-password");
        mvc.perform(put("/api/v1/member/regions").with(csrf()).contentType("application/json").content("{\"regions\":[]}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/api/v1/member/regions").header("Authorization", "Bearer " + member.accessToken()).with(csrf())
                        .contentType("application/json").content("{\"regions\":[\"없는지역\"]}"))
                .andExpect(status().isBadRequest());
        assertTrue(auth.user(member.user().id()).regionPromptPending());
    }

    @Test
    void socialPersistenceIsRetainedBySessionRotation() {
        for (boolean keep : List.of(false, true)) {
            var tokens = auth.social("google", UUID.randomUUID().toString(), "소셜 회원", UUID.randomUUID() + "@example.invalid", keep);
            assertEquals(keep, auth.refresh(tokens.refresh()).persistent());
        }
    }
}
