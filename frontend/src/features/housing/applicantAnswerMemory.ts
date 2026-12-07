import type { Answer, Preparation, Question } from './types';
import {
    answerOptions,
    needsFollowUp,
    questionKind,
    validSubmittedAnswer,
} from './questions';
import { answerConflictMessages } from './answerDependencies';

export interface ApplicantAnswerHistory {
    preparationId: string;
    noticeId: string;
    questions: Question[];
    answers: Record<string, Answer>;
    answerRecordedAt?: Record<string, string>;
}

const normalized = (text: string) =>
    text.normalize('NFKC').replace(/\s+/g, '').trim();
const same = (a: Answer | undefined, b: Answer | undefined) =>
    JSON.stringify(a) === JSON.stringify(b);

// These labels describe facts, not a notice's eligibility judgement. Matching the
// fact's full wording is deliberate. Compound facts (e.g. foreign spouse OR
// another foreign family member) cannot be reinterpreted as a foreign spouse.
const familyLabels: Record<string, string> = {
    배우자와같은등본이에요: 'SAME_REGISTER',
    배우자와같은주민등록등본이에요: 'SAME_REGISTER',
    배우자가같은등본에있어요: 'SAME_REGISTER',
    배우자와등본이달라요: 'SEPARATE_REGISTER',
    배우자와주민등록등본이달라요: 'SEPARATE_REGISTER',
    배우자가다른등본에있어요: 'SEPARATE_REGISTER',
    '미혼·이혼·사별로배우자가없어요': 'NO_SPOUSE',
    '미혼이거나이혼·사별로배우자가없어요': 'NO_SPOUSE',
    '배우자가없어요·미혼·이혼·사별등': 'NO_SPOUSE',
    배우자가없어요: 'NO_SPOUSE',
    배우자가외국인이에요: 'FOREIGN_SPOUSE',
};

function factualChoices(question: Question) {
    if (
        !/배우자|가족/.test(question.title) ||
        question.applicability ||
        /공고일|기준일|신청일|입주일|20\d{2}/.test(question.title)
    )
        return null;
    const options = answerOptions(question).filter(
        (o) => o.value !== 'UNKNOWN',
    );
    const mapped = options.map((o) => ({
        value: o.value,
        fact: familyLabels[normalized(o.label)],
    }));
    const known = mapped.filter((o) => o.fact);
    if (
        !known.length ||
        new Set(known.map((o) => o.fact)).size !== known.length
    )
        return null;
    return mapped;
}

function inputKey(question: Question) {
    if (question.reviewRequired) return null;
    const kind = questionKind(question);
    const facts = factualChoices(question);
    if (facts) return 'family-register';
    // An actual date of birth/marriage is portable. "19 or older at publication"
    // is not a date of birth and cannot establish age at another notice's date.
    if (
        kind === 'DATE' &&
        /^(생년월일|혼인신고일|결혼한날)(은|이|을|를)?(언제인가요|언제예요|입력해주세요)?[?.]?$/u.test(
            normalized(question.title),
        )
    )
        return (
            (/생년/.test(question.title)
                ? 'date-of-birth'
                : 'date-of-marriage') +
            ':' +
            normalized(question.reason)
        );
    const text = `${question.title} ${question.reason}`;
    if (
        /공고일|기준일|신청일|입주일|이후|이전|이내|최근|해당\s*지역|신청\s*지역/.test(
            text,
        )
    )
        return null;
    const rawAmount =
        kind === 'NUMBER' &&
        /소득|자산|재산|자동차/.test(question.title) &&
        /얼마|금액/.test(question.title) &&
        !/%|이상|이하|초과|미만|한도|기준|배점|소득인정액/.test(text) &&
        !!question.constraints?.unit;
    if (
        !rawAmount &&
        /자격|기준|순위|배점|신청|청약|접수|소득|자산|재산|무주택|주택\s*보유|공급\s*유형|나이|성년|거주\s*조건|예외/.test(
            question.title,
        )
    )
        return null;
    // Limit generic matching to factual family/residence inputs. Do not reuse
    // an acknowledgement, a selected application method, or an eligibility pass.
    if (
        !rawAmount &&
        !/가족|배우자|혼인|결혼|자녀|가구원|주소|거주지|생년월일|어디.*살고/.test(
            question.title,
        )
    )
        return null;
    if (kind === 'SINGLE' || kind === 'MULTIPLE') {
        const options = answerOptions(question).filter(
            (o) => o.value !== 'UNKNOWN',
        );
        if (
            !options.length ||
            options.some(
                (o) =>
                    /^(YES|NO|MEETS|DOES_NOT_MEET|ACK|CHECKED|CONFIRMED)$/.test(
                        o.value,
                    ) ||
                    /기준|확인했|신청|이상|이하|미만|초과|\d/.test(o.label),
            )
        )
            return null;
    }
    return JSON.stringify([
        normalized(question.title),
        normalized(question.reason),
        kind,
        question.constraints ?? null,
        answerOptions(question)
            .map((o) => [o.value, normalized(o.label), !!o.requiresFollowUp])
            .sort(),
    ]);
}

function contextKey(
    question: Question,
    questions: readonly Question[],
    answers: Readonly<Record<string, Answer>>,
) {
    const parentIds = new Set([
        ...(question.applicability ? [question.applicability.questionId] : []),
        ...(question.answerDependencies ?? []).map((d) => d.questionId),
        ...questions
            .filter((q) =>
                q.answerDependencies?.some((d) => d.questionId === question.id),
            )
            .map((q) => q.id),
    ]);
    const context: string[] = [];
    for (const id of parentIds) {
        const parent = questions.find((q) => q.id === id);
        const answer = answers[id];
        if (
            !parent ||
            answer === undefined ||
            needsFollowUp(parent, answer, answers, questions)
        )
            return null;
        // Include the original parent criteria/options, not only enum IDs.
        context.push(
            JSON.stringify([
                normalized(parent.title),
                normalized(parent.reason),
                parent.inputKind,
                parent.constraints,
                parent.options,
                answer,
            ]),
        );
    }
    if (question.applicability) {
        const answer = answers[question.applicability.questionId];
        if (
            !(Array.isArray(answer) ? answer : [answer]).some((v) =>
                question.applicability!.answerValues.includes(String(v)),
            )
        )
            return null;
    }
    return JSON.stringify(context.sort());
}

function translatedAnswer(
    source: Question,
    target: Question,
    value: Answer,
): Answer | undefined {
    const sourceFacts = factualChoices(source),
        targetFacts = factualChoices(target);
    if (!sourceFacts || !targetFacts) return value;
    const values = Array.isArray(value) ? value : [value];
    const translated = values.map((v) => {
        const fact = sourceFacts.find((s) => s.value === v)?.fact;
        return fact
            ? targetFacts.find((t) => t.fact === fact)?.value
            : undefined;
    });
    if (translated.some((v) => !v)) return undefined;
    return questionKind(target) === 'MULTIPLE'
        ? answerOptions(target)
              .map((o) => o.value)
              .filter((v) => translated.includes(v))
        : translated.length === 1
          ? translated[0]
          : undefined;
}

/** No writes. A suggestion must still be confirmed through the normal answer form. */
export function rememberedApplicantAnswer(
    target: Question,
    questions: readonly Question[],
    answers: Readonly<Record<string, Answer>>,
    history: readonly ApplicantAnswerHistory[],
    excludePreparationId?: string,
): Answer | undefined {
    const key = inputKey(target),
        context = contextKey(target, questions, answers);
    if (!key || context === null || answers[target.id] !== undefined)
        return undefined;
    const candidates: { value: Answer | undefined; time: number }[] = [];
    for (const record of history) {
        if (record.preparationId === excludePreparationId) continue;
        for (const source of record.questions) {
            if (
                inputKey(source) !== key ||
                contextKey(source, record.questions, record.answers) !== context
            )
                continue;
            const original = record.answers[source.id];
            if (original === undefined) continue;
            const value = translatedAnswer(source, target, original);
            const time =
                Date.parse(record.answerRecordedAt?.[source.id] ?? '') || 0;
            // A more recent UNKNOWN or conflict cancels older facts; it is not skipped.
            const usable =
                value !== undefined &&
                validSubmittedAnswer(target, value) &&
                !needsFollowUp(
                    source,
                    original,
                    record.answers,
                    record.questions,
                ) &&
                !needsFollowUp(
                    target,
                    value,
                    { ...answers, [target.id]: value },
                    questions,
                ) &&
                !questions.some(
                    (q) =>
                        answerConflictMessages(
                            q,
                            q.id === target.id ? value : answers[q.id],
                            { ...answers, [target.id]: value },
                            questions,
                        ).length,
                );
            candidates.push({ value: usable ? value : undefined, time });
        }
    }
    const newest = Math.max(0, ...candidates.map((c) => c.time));
    const latest = candidates.filter((c) => c.time === newest);
    const value = latest[0]?.value;
    return value !== undefined &&
        latest.every((c) => c.value !== undefined && same(c.value, value))
        ? value
        : undefined;
}

export function recordApplicantAnswerTimes(
    previous: Preparation,
    next: Preparation,
    confirmedId?: string,
    now = new Date().toISOString(),
) {
    return Object.fromEntries(
        Object.entries(next.answers).flatMap(([id, value]) => {
            const time =
                id === confirmedId || !same(value, previous.answers[id])
                    ? now
                    : previous.answerRecordedAt?.[id];
            return time ? [[id, time]] : [];
        }),
    );
}
