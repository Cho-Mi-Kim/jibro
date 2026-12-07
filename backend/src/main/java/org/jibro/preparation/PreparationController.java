package org.jibro.preparation;

import static org.jibro.notice.HousingModels.*;

import java.util.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/preparations")
public class PreparationController {
    private final PreparationService service;

    public PreparationController(PreparationService service) {
        this.service = service;
    }

    public record Start(@NotNull UUID noticeId, @Min(1) int version) {
    }

    public record Answers(@Min(1) int revision, @NotNull Map<String, Object> answers,
                          @Size(max = 200) String answeredQuestionId) {
    }

    public record Refresh(@Min(1) int revision, @Min(1) int version) {
    }

    @PostMapping("/{id}/refresh")
    Preparation refresh(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Refresh body) {
        return service.refresh(jwt.getSubject(), id, body.revision(), body.version());
    }

    public record DocumentUpdate(@Min(1) int revision, @NotNull DocumentState state,
                                 @NotNull @Size(max = 2000) String note) {
    }

    public record ScheduleUpdate(@Min(1) int revision, @NotNull Boolean recorded) {
    }

    public record FollowUpUpdate(@Min(1) int revision, @NotNull FollowUpResult result,
                                 @Min(1) @Max(999999) Integer waitlistNumber,
                                 @NotNull Boolean documentsSubmitted, @NotNull Boolean contractCompleted,
                                 @NotNull Boolean movedIn) {
    }

    @PutMapping("/{id}/follow-up")
    Preparation followUp(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody FollowUpUpdate body) {
        return service.followUp(jwt.getSubject(), id, body.revision(),
                new FollowUp(body.result(), body.waitlistNumber(), body.documentsSubmitted(), body.contractCompleted(), body.movedIn()));
    }

    @GetMapping
    List<PreparationListItem> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(jwt.getSubject());
    }

    @GetMapping("/{id}")
    Preparation get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.get(jwt.getSubject(), id);
    }

    @GetMapping("/answer-memory")
    org.springframework.http.ResponseEntity<List<ApplicantAnswerHistory>> answerHistory(@AuthenticationPrincipal Jwt jwt) {
        return org.springframework.http.ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore())
            .body(service.answerHistory(jwt.getSubject()));
    }

    @PostMapping
    Preparation start(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Start body) {
        return service.start(jwt.getSubject(), body.noticeId(), body.version());
    }

    @PutMapping("/{id}/answers")
    Preparation answers(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Answers body) {
        return service.answers(jwt.getSubject(), id, body.revision(), body.answers(), body.answeredQuestionId());
    }

    @PatchMapping("/{id}/documents/{documentId}")
    Preparation document(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable String documentId, @Valid @RequestBody DocumentUpdate body) {
        return service.document(jwt.getSubject(), id, documentId, body.revision(), body.state(), body.note());
    }

    @PatchMapping("/{id}/schedules/{scheduleId}")
    Preparation schedule(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable String scheduleId, @Valid @RequestBody ScheduleUpdate body) {
        return service.schedule(jwt.getSubject(), id, scheduleId, body.revision(), body.recorded());
    }
}
