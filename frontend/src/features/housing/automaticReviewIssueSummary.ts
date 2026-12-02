import {
    conciseNoticeText,
    summaryNarrationSentences,
} from './conciseNoticeText';
import { mapExplanationText } from './summaryTone';

type IssueText = { title: string; detail: string };

const uncertain =
    /누락|빠져|빠진|없(?:어|습|으|다)|달라|다르|상이|불일치|일치하지|모호|불명확|명확하지|미정|미확정|정해지지|확정되지|확인(?:이)?\s*(?:필요|되지|할 수 없)|알 수 없/u;

// Drop only self-contained review/preparation boilerplate, never a factual
// sentence merely because it does not contain an uncertainty keyword.
const sourceCheck =
    /^(?:(?:공식|최신|정정|공고문?|원문|첨부|자료|문서|상세|PDF|HWPX?|와|과|및|을|를|다시)[\s·,]*)+(?:대조|비교|검토|확인)(?:했어요|했습니다|해요|합니다)[.!]?$/iu;
const preparationNote =
    /^(?:확인된\s*(?:조건|서류|일정|안내)(?:\s*(?:과|와|및|·|,)\s*(?:조건|서류|일정|안내))*[은는을를]?\s*계속\s*준비할 수 (?:있어요|있습니다)|(?:다른|나머지)\s*(?:조건|자격|서류|일정|준비)(?:\s*(?:과|와|및|·|,)\s*(?:조건|자격|서류|일정|준비))*[은는도]?\s*(?:확인됐어요|확인되었습니다|확인됐습니다|확인되어 있어요|계속 진행할 수 있어요|계속 진행할 수 있습니다))[.!]?$/u;
const qualified =
    /\d|예외|제외|않|아니|없|한정|해당|경우|다만|단,|이하|이상|미만|초과|이전|이후|만\s*(?:적용|확인|해당)/u;

function plainReason(text: string): string {
    return conciseNoticeText(
        mapExplanationText(text, (part) =>
            part
                .replace(
                    /공식 자료의 아래 안내가 서로 다릅니다/gu,
                    '자료마다 안내가 달라요',
                )
                .replace(
                    /공식 자료에 서로 다른 기준이 있습니다/gu,
                    '자료마다 기준이 달라요',
                )
                .replace(
                    /공식 자료에 기재된 날짜 또는 시각이 서로 다릅니다/gu,
                    '자료마다 날짜나 시각이 달라요',
                )
                .replace(/누락되어 있습니다|누락되었습니다/gu, '빠져 있어요')
                .replace(/기재되어 있지 않습니다/gu, '적혀 있지 않아요')
                .replace(/기재되어 있습니다/gu, '적혀 있어요')
                .replace(
                    /서로 상이합니다|서로 상이해요|상이합니다/gu,
                    '서로 달라요',
                )
                .replace(/상이한/gu, '서로 다른')
                .replace(/일치하지 않습니다/gu, '서로 맞지 않아요')
                .replace(
                    /(?:명확하지 않습니다|명확하지 않다)(?=[.!?。！？;\s]|$)/gu,
                    '분명하지 않아요',
                )
                .replace(/확정되지 않았습니다/gu, '확정되지 않았어요')
                .replace(/미확정입니다/gu, '아직 확정되지 않았어요')
                .replace(/미정입니다/gu, '아직 정해지지 않았어요'),
        ),
    );
}

export function automaticReviewIssueSummary({
    title,
    detail,
}: IssueText): string {
    if (!detail.trim()) {
        return plainReason(title).replace(/확인\s*필요$/u, '확인이 필요해요');
    }
    const sentences = summaryNarrationSentences(detail);
    const retained = uncertain.test(detail)
        ? sentences.filter(
              (sentence) =>
                  qualified.test(sentence) ||
                  (!sourceCheck.test(sentence) &&
                      !preparationNote.test(sentence)),
          )
        : sentences;
    // No character/sentence limit: source values, scope, exceptions and trailing
    // qualifications remain even when preserving them requires more than two sentences.
    const text =
        retained.length && retained.length < sentences.length
            ? retained.join(' ')
            : detail;
    const summary = plainReason(text);
    // Generated conflict payloads can name the audience, document, round or desk
    // only in their title. Copy that label; never infer an audience from it.
    const subject = title
        .replace(/\s*(?:(?:기관|공식)\s*)?확인(?:\s*필요)?$/u, '')
        .trim();
    if (
        subject &&
        !/^(?:일부|추가|확인|기관|공식|안내|내용|항목|사유|사항|기준)$/u.test(
            subject,
        ) &&
        /^(?:공식|첨부)\s*(?:자료|문서)(?:의|에)?/u.test(detail) &&
        !summary.includes(subject)
    ) {
        return `${subject}: ${summary}`;
    }
    return summary;
}
