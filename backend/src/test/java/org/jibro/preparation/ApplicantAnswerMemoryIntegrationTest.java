package org.jibro.preparation;

import static org.jibro.notice.HousingModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.LocalDate;
import java.util.*;

import org.jibro.auth.AuthService;
import org.jibro.notice.NoticeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApplicantAnswerMemoryIntegrationTest {
    @Autowired
    AuthService auth;
    @Autowired
    NoticeService notices;
    @Autowired
    PreparationService preparations;
    @Autowired
    JdbcTemplate db;
    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    AuthService.Tokens owner, other;
    Preparation p;
    UUID id;

    @BeforeEach
    void setup() {
        assertEquals("jibro_test", db.queryForObject("SELECT current_database()", String.class));
        owner = member();
        other = member();
        var evidence = new Evidence("검증 자료", null, "2026-12-04");
        var question = new Question("family", "배우자와 등본이 같나요?", "내 가족 상황", evidence,
            List.of(new AnswerOption("SAME", "배우자와 같은 등본이에요"), new AnswerOption("SEPARATE", "배우자와 등본이 달라요"), new AnswerOption("UNKNOWN", "모름", true)));
        var content = new Content("테스트", evidence, List.of(), List.of(question),
            List.of(new DocumentTemplate("spouse", "배우자 등본", "family", "발급", "기관", null, evidence, List.of("SEPARATE"))), List.of());
        var notice = notices.insert(UUID.randomUUID().toString(), "기억 검증", "기관", "서울", "임대", LocalDate.now(), LocalDate.now().plusDays(20), LocalDate.now(), content);
        notices.samplePublish(notice, "PASS");
        p = preparations.start(owner.user().id(), notice, 1);
        id = UUID.fromString(p.id);
        preparations.start(other.user().id(), notice, 1);
    }

    AuthService.Tokens member() {
        var email = UUID.randomUUID() + "@example.invalid";
        auth.signup("기억 검증", email, "test-password-123");
        return auth.login(email, "test-password-123");
    }

    @Test
    void historyRequiresAuthenticationIsOwnerScopedAndNeverIncludesNotes() throws Exception {
        p = preparations.answers(owner.user().id(), id, p.revision, Map.of("family", "SEPARATE"), "family");
        preparations.document(owner.user().id(), id, "spouse", p.revision, DocumentState.IN_PROGRESS, "PRIVATE_NOTE");
        mvc.perform(get("/api/v1/preparations/answer-memory")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/preparations/answer-memory").header("Authorization", "Bearer " + other.accessToken()))
            .andExpect(status().isOk()).andExpect(content().json("[]"));
        var response = mvc.perform(get("/api/v1/preparations/answer-memory").header("Authorization", "Bearer " + owner.accessToken()))
            .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(jsonPath("$[0].answers.family").value("SEPARATE"))
            .andExpect(jsonPath("$[0].answerRecordedAt.family").isString())
            .andExpect(jsonPath("$[0].documents").doesNotExist()).andReturn();
        assertFalse(response.getResponse().getContentAsString().contains("PRIVATE_NOTE"));
    }

    @Test
    void answerConfirmationUpdatesMemoryAndDocumentEditsDoNotChangeItsTimestamp() throws Exception {
        mvc.perform(put("/api/v1/preparations/" + id + "/answers").header("Authorization", "Bearer " + owner.accessToken())
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("revision", p.revision,
                    "answers", Map.of("family", "SEPARATE"), "answeredQuestionId", "family"))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.documents[0].necessity").value("CONDITIONAL"));
        p = preparations.get(owner.user().id(), id);
        var recorded = p.answerRecordedAt.get("family");
        p = preparations.document(owner.user().id(), id, "spouse", p.revision, DocumentState.IN_PROGRESS, "메모");
        assertEquals(recorded, preparations.answerHistory(owner.user().id()).get(0).answerRecordedAt().get("family"));
        p = preparations.answers(owner.user().id(), id, p.revision, Map.of("family", "UNKNOWN"), "family");
        assertEquals("UNKNOWN", preparations.answerHistory(owner.user().id()).get(0).answers().get("family"));
        assertNotNull(p.answerRecordedAt.get("family"));
    }

    @Test
    void rejectedSaveCannotWriteMemoryAndArchiveIsReadableButDeletionRemovesIt() {
        p = preparations.answers(owner.user().id(), id, p.revision, Map.of("family", "SAME"));
        var before = preparations.answerHistory(owner.user().id());
        assertThrows(IllegalArgumentException.class, () -> preparations.answers(owner.user().id(), id, p.revision, Map.of("family", "INVALID"), "family"));
        assertEquals(before, preparations.answerHistory(owner.user().id()));
        db.update("UPDATE preparation SET archived_at=now() WHERE id=?", id);
        assertEquals(1, preparations.answerHistory(owner.user().id()).size());
        db.update("DELETE FROM preparation WHERE id=?", id);
        assertTrue(preparations.answerHistory(owner.user().id()).isEmpty());
    }

    @Test
    void legacyAnswersAreReadWithoutInventingConfirmationDatesOrWritingOnRead() {
        p = preparations.answers(owner.user().id(), id, p.revision, Map.of("family", "SAME"));
        db.update("UPDATE preparation SET snapshot=snapshot #- '{preparation,answerRecordedAt}' WHERE id=?", id);
        var before = db.queryForObject("SELECT snapshot::text FROM preparation WHERE id=?", String.class, id);
        assertTrue(preparations.answerHistory(owner.user().id()).get(0).answerRecordedAt().isEmpty());
        assertEquals(before, db.queryForObject("SELECT snapshot::text FROM preparation WHERE id=?", String.class, id));
    }
}
