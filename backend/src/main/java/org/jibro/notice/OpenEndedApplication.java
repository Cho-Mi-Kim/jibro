package org.jibro.notice;

import java.util.List;
import java.util.regex.Pattern;

import org.jibro.notice.HousingModels.ApplicationTiming;
import org.jibro.notice.HousingModels.ScheduleTemplate;

/**
 * Recognizes explicit open-ended intake in reviewed schedules, never from a notice title.
 * The same expressions drive lightweight SQL listing filters and the full detail response.
 */
public final class OpenEndedApplication {
    private static final String INTAKE_TITLE = "^(신청[ ]*접수|신청|접수)[ ]*(시작|개시)([ ]*[(][^)]*([0-9]{1,2}:[0-9]{2}|[0-9]{1,2}시)[^)]*[)])?[ ]*$";
    private static final String DESCRIPTION = "^[ ]*모집[ ]*(완료[ ]*시[ ]*마감|마감[ ]*시까지)([ ]*[·,.(]|[ ]*$)";
    private static final Pattern INTAKE = Pattern.compile(INTAKE_TITLE);
    private static final Pattern EXPLICIT_DESCRIPTION = Pattern.compile(DESCRIPTION);

    public static final String JSON_PATH = "$.schedules[*] ? (@.title == \"" + ApplicationTiming.UNTIL_FILLED_SESSION
            + "\" || (@.title like_regex \"" + INTAKE_TITLE + "\" && @.timingDescription like_regex \"" + DESCRIPTION
            + "\" && @.evidence.url like_regex \"^https?://\" && @.evidence.checkedAt like_regex \"^[0-9]{4}-[0-9]{2}-[0-9]{2}$\"))";

    private OpenEndedApplication() {
    }

    public static boolean confirmed(List<ScheduleTemplate> schedules) {
        return schedules != null && schedules.stream().anyMatch(OpenEndedApplication::confirmed);
    }

    private static boolean confirmed(ScheduleTemplate schedule) {
        if (schedule == null || schedule.title() == null) return false;
        if (ApplicationTiming.UNTIL_FILLED_SESSION.equals(schedule.title())) return true;
        var evidence = schedule.evidence();
        return INTAKE.matcher(schedule.title()).find() && schedule.timingDescription() != null
                && EXPLICIT_DESCRIPTION.matcher(schedule.timingDescription()).find()
                && evidence != null && evidence.url() != null && evidence.url().matches("^https?://.*")
                && evidence.checkedAt() != null && evidence.checkedAt().matches("[0-9]{4}-[0-9]{2}-[0-9]{2}");
    }
}
