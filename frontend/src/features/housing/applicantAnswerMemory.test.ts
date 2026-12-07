import { describe, expect, it } from 'vitest';
import {
    rememberedApplicantAnswer,
    recordApplicantAnswerTimes,
    type ApplicantAnswerHistory,
} from './applicantAnswerMemory';
import type { Answer, Question, Preparation } from './types';

export const family: Question = {
    id: 'family',
    title: '함께 확인할 가족 상황이 있나요?',
    reason: '가족 관계를 골라 주세요.',
    evidence: { label: '공고문', url: null, checkedAt: '2026-12-04' },
    inputKind: 'MULTIPLE',
    options: [
        { value: 'SAME', label: '배우자와 같은 등본이에요' },
        { value: 'SEPARATE', label: '배우자와 등본이 달라요' },
        { value: 'UNMARRIED', label: '미혼·이혼·사별로 배우자가 없어요' },
        { value: 'FOREIGN', label: '배우자나 함께 심사할 가족이 외국인이에요' },
        {
            value: 'CHANGED',
            label: '공고일 이후 주소·세대주·등본이 바뀌었어요',
        },
        { value: 'UNKNOWN', label: '잘 모르겠어요', requiresFollowUp: true },
    ],
};
function history(
    question = family,
    value: Answer = ['SEPARATE'],
    time?: string,
): ApplicantAnswerHistory {
    return {
        preparationId: 'previous',
        noticeId: 'notice-a',
        questions: [question],
        answers: { [question.id]: value },
        answerRecordedAt: time ? { [question.id]: time } : {},
    };
}
const reused = (
    records: ApplicantAnswerHistory[],
    target: Question = family,
    answers: Record<string, Answer> = {},
) => rememberedApplicantAnswer(target, [target], answers, records);

describe('계정에 저장된 사실의 공고 간 자동 입력', () => {
    it('공고·질문 ID와 선택지 값이 달라도 명확한 배우자 등본 사실만 연결한다', () => {
        const target = {
            ...family,
            id: 'new-family',
            title: '배우자와 등본이 같나요?',
            inputKind: 'SINGLE' as const,
            options: [
                { value: 'TOGETHER', label: '배우자가 같은 등본에 있어요' },
                { value: 'APART', label: '배우자가 다른 등본에 있어요' },
                { value: 'UNKNOWN', label: '잘 모르겠어요' },
            ],
        };
        expect(reused([history()], target)).toBe('APART');
    });
    it('공고일 이후 변경 여부나 배우자 또는 다른 외국인 가족이라는 복합 답변은 추정하지 않는다', () => {
        expect(reused([history(family, ['CHANGED'])])).toBeUndefined();
        expect(reused([history(family, ['FOREIGN'])])).toBeUndefined();
        expect(
            reused([history()], {
                ...family,
                title: '공고일 기준 배우자와 등본이 같나요?',
            }),
        ).toBeUndefined();
    });
    it('기존 답변과 직접 입력 중인 값은 UNKNOWN도 덮어쓰지 않는다', () => {
        expect(
            reused([history()], family, { family: 'UNKNOWN' }),
        ).toBeUndefined();
        expect(reused([history()], family, { family: [] })).toBeUndefined();
    });
    it('확인 시각이 없는 예전 기록이 서로 다르면 선택하지 않는다', () => {
        expect(reused([history(), history(family, ['SAME'])])).toBeUndefined();
        expect(reused([history(), history()])).toEqual(['SEPARATE']);
    });
    it('서류 수정 순서 대신 마지막으로 답변을 확인한 시각을 사용하고 최신 모름은 이전 정보를 취소한다', () => {
        const old = history(family, ['SAME'], '2026-12-01T00:00:00Z');
        const recent = history(family, ['SEPARATE'], '2026-12-04T00:00:00Z');
        expect(reused([recent, old])).toEqual(['SEPARATE']);
        expect(
            reused([
                old,
                recent,
                history(family, 'UNKNOWN', '2026-12-04T01:00:00Z'),
            ]),
        ).toBeUndefined();
    });
    it('동일 시각의 모순과 공식 확인 필요 항목을 자동 적용하지 않는다', () => {
        expect(
            reused([
                history(family, ['SAME'], '2026-12-04T00:00:00Z'),
                history(family, ['SEPARATE'], '2026-12-04T00:00:00Z'),
            ]),
        ).toBeUndefined();
        expect(
            reused([history()], { ...family, reviewRequired: true }),
        ).toBeUndefined();
        expect(
            reused([history({ ...family, reviewRequired: true })]),
        ).toBeUndefined();
    });
    it('동일한 준비 기록을 자기 자신의 기억으로 사용하지 않는다', () => {
        expect(
            rememberedApplicantAnswer(
                family,
                [family],
                {},
                [history()],
                'previous',
            ),
        ).toBeUndefined();
    });
    it.each([
        '소득 기준에 맞나요?',
        '집이 없어야 하는 무주택 기준에 맞나요?',
        '공고일에 만 19세 이상인가요?',
        '어떤 유형으로 신청하나요?',
        '어떤 방법으로 신청하나요?',
    ])('공고별 판단/선택은 재사용하지 않는다: %s', (title) => {
        const q: Question = {
            ...family,
            title,
            inputKind: 'SINGLE',
            options: [
                { value: 'MEETS', label: '기준에 맞아요' },
                { value: 'UNKNOWN', label: '모르겠어요' },
            ],
        };
        expect(reused([history(q, 'MEETS')], q)).toBeUndefined();
    });
    it('가구원 수의 범위·단위나 숫자 제한이 다르면 재사용하지 않는다', () => {
        const q: Question = {
            ...family,
            title: '함께 사는 가구원 수',
            reason: '같은 등본에 있는 가족 수를 입력해 주세요.',
            inputKind: 'NUMBER',
            options: [],
            constraints: { min: 1, max: 20, unit: '명' },
        };
        expect(reused([history(q, 3)], { ...q, id: 'count' })).toBe(3);
        expect(
            reused([history(q, 3)], {
                ...q,
                reason: '배우자와 자녀 수를 입력해 주세요.',
            }),
        ).toBeUndefined();
        expect(
            reused([history(q, 3)], {
                ...q,
                constraints: { min: 1, max: 2, unit: '명' },
            }),
        ).toBeUndefined();
    });
    it('실제 생년월일은 옮기되 가족의 생년월일이나 허용 범위 밖 날짜로 바꾸지 않는다', () => {
        const q: Question = {
            ...family,
            title: '생년월일',
            reason: '내 생년월일을 입력해 주세요.',
            inputKind: 'DATE',
            options: [],
        };
        expect(reused([history(q, '1995-03-20')], { ...q, id: 'birth' })).toBe(
            '1995-03-20',
        );
        expect(
            reused([history(q, '1995-03-20')], {
                ...q,
                reason: '배우자의 생년월일을 입력해 주세요.',
            }),
        ).toBeUndefined();
        expect(
            reused([history(q, '1995-03-20')], {
                ...q,
                constraints: { minDate: '2000-01-01' },
            }),
        ).toBeUndefined();
    });
    it('실제 소득 금액은 같은 가구 범위·단위로만 옮기고 충족 여부로 변환하지 않는다', () => {
        const q: Question = {
            ...family,
            title: '우리 가구 월소득은 얼마인가요?',
            reason: '함께 사는 가족의 세전 월소득 합계를 입력해 주세요.',
            inputKind: 'NUMBER',
            options: [],
            constraints: { min: 0, unit: '원' },
        };
        expect(reused([history(q, 2500000)], { ...q, id: 'income-raw' })).toBe(
            2500000,
        );
        expect(
            reused([history(q, 2500000)], {
                ...q,
                constraints: { min: 0, unit: '만원' },
            }),
        ).toBeUndefined();
        expect(
            reused([history(q, 2500000)], {
                ...q,
                reason: '본인 소득만 입력해 주세요.',
            }),
        ).toBeUndefined();
    });
    it('신청 유형이 다르거나 불명확하면 유형 의존 답변은 자동 입력하지 않는다', () => {
        const parent: Question = {
            ...family,
            id: 'type',
            title: '신청 유형',
            reason: '유형별 심사 범위가 달라요.',
            inputKind: 'SINGLE',
            options: [
                { value: 'YOUTH', label: '청년' },
                { value: 'NEWLYWED', label: '신혼' },
                { value: 'UNKNOWN', label: '모름' },
            ],
        };
        const q = {
            ...family,
            answerDependencies: [
                {
                    questionId: 'type',
                    answerValues: ['YOUTH'],
                    conflictingValues: ['SAME'],
                    requiredDocumentIds: [],
                    message: '다시 확인',
                },
            ],
        };
        const record = {
            ...history(q),
            questions: [q, parent],
            answers: { family: ['SEPARATE'], type: 'NEWLYWED' },
        };
        expect(
            rememberedApplicantAnswer(q, [q, parent], {}, [record]),
        ).toBeUndefined();
        expect(
            rememberedApplicantAnswer(q, [q, parent], { type: 'YOUTH' }, [
                record,
            ]),
        ).toBeUndefined();
        expect(
            rememberedApplicantAnswer(q, [q, parent], { type: 'NEWLYWED' }, [
                record,
            ]),
        ).toEqual(['SEPARATE']);
    });
    it('다른 질문의 기존 답변과 모순을 만들지 않는다', () => {
        const q: Question = {
            ...family,
            id: 'other',
            answerDependencies: [
                {
                    questionId: 'family',
                    answerValues: ['SEPARATE'],
                    conflictingValues: ['SAME'],
                    requiredDocumentIds: [],
                    message: '충돌',
                },
            ],
        };
        expect(
            rememberedApplicantAnswer(
                family,
                [family, q],
                { other: ['SAME'] },
                [history()],
            ),
        ).toBeUndefined();
    });
    it('전체 답변 저장에서도 실제 바꾼 답변/명시적으로 확인한 답변만 확인 시각이 갱신된다', () => {
        const p = {
            answers: { a: 'YES', b: 'NO' },
            answerRecordedAt: { a: 'old-a', b: 'old-b', removed: 'old' },
        } as unknown as Preparation;
        expect(
            recordApplicantAnswerTimes(
                p,
                { ...p, answers: { a: 'YES', b: 'NO' } },
                'a',
                'new',
            ),
        ).toEqual({ a: 'new', b: 'old-b' });
    });
});
