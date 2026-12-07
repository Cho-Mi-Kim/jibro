package org.jibro.preparation;

import java.util.List;
import java.util.Map;

import org.jibro.notice.HousingModels.Question;

/**
 * Only the signed-in owner's saved input; no document notes or historical snapshots.
 */
public record ApplicantAnswerHistory(String preparationId, String noticeId, List<Question> questions,
                                     Map<String, Object> answers, Map<String, String> answerRecordedAt) {
}
