import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reviewIssueSummary } from './reviewIssueSummary';
import type { ReviewIssue } from './types';

const snapshot = JSON.parse(
    readFileSync(
        '../docs/reviews/2026-12-01-jeungpyeong-and-partial/partial-notices.json',
        'utf8',
    ),
) as { notices: Array<{ id: string; issues: ReviewIssue[] }> };

const reviewedExamples = [
    {
        noticeId: '4788eb85-ca45-4713-b7a3-25032a4654b0',
        issueId: 'duplicate-form',
        summary:
            '필수인 ‘예비입주자 중복선정 불가사항 확인서’가 첨부에 없어, 이번 모집용 양식을 LH 수원권지사에 요청해야 해요.',
    },
    {
        noticeId: '9a1ee6e4-2572-4ffe-9527-c063c366652b',
        issueId: 'child-uplift-scope',
        summary:
            '자녀 가산에 필요한 증빙은 안내돼 있지만, 적용할 출생일·가산율·소득·자산 한도는 빠져 있어요.',
    },
    {
        noticeId: '9a1ee6e4-2572-4ffe-9527-c063c366652b',
        issueId: 'premarriage-form',
        summary:
            '공고는 혼인 7년 이내와 완화 10년 이내를 구분하지만, 예비신혼 서약서는 총 혼인기간이 7년을 넘으면 무효라고 해요. 재혼 등으로 이 차이에 해당하면 서약 문구나 수정 양식을 LH에 확인해야 해요.',
    },
    {
        noticeId: 'd29256ae-f5b2-4b04-a971-72b25f00ea6b',
        issueId: 'CHUNGJU_RESULT_YEAR_CONFLICT',
        summary:
            '예비입주자 발표가 같은 공식 안내에서 2026년 7월 6일과 2027년 7월 6일 오전 10시 이후로 다르게 적혀 있어요.',
    },
    {
        noticeId: 'd29256ae-f5b2-4b04-a971-72b25f00ea6b',
        issueId: 'CHUNGJU_RESIDENCE_SCORE_REGION_MISSING',
        summary:
            '계속거주 점수표의 지역명이 ‘000’으로 비어 있어, 충주시 전체의 거주기간을 뜻하는지 확인이 필요해요.',
    },
    {
        noticeId: 'c492f779-58e0-40b9-bac4-66830c698ff5',
        issueId: 'proxy_form_method',
        summary:
            '위임장은 배우자 이외 대리인용이고 인감란만 있어, 배우자가 대신 갈 때의 서류와 서명으로 위임하는 방법을 확인해야 해요. 인감증명서도 본문은 대리발급을 허용하지만 양식은 본인발급분을 요구해요.',
    },
    {
        noticeId: '65d673cf-5528-43fb-9f4e-82ca5357879b',
        issueId: 'first-day-time',
        summary:
            '삼척원조의 6월 24일 접수 시작이 13:30과 14:00로 달라, 13:30~14:00에 받은 접수순번만 확인이 필요해요. 14:00~15:00 접수는 공통으로 확인됐어요.',
    },
    {
        noticeId: 'de920f26-fdcc-4beb-b26b-6a18d4f54f46',
        issueId: 'renewal-surcharge',
        summary:
            '재계약 때 소득이 150%를 넘은 1·2회의 보증금·월세를 본문은 올린다고 하지만, 별지7과 남원시 신청서 양식은 올리지 않는다고 해요.',
    },
    {
        noticeId: 'db9f1ec3-d6aa-4453-8436-7d9cc0855a89',
        issueId: 'dh-history-conflict',
        summary:
            '무주택을 지켜야 하는 시작일이 본문은 신청일, 유의사항은 2월 2일 공고일로 달라요. 공고에서 허용한 주택 1호 예외는 유지되며, 공고 후 신청 전에 집을 사거나 판 경우의 적용 기준만 확인이 필요해요.',
    },
    {
        noticeId: 'db9f1ec3-d6aa-4453-8436-7d9cc0855a89',
        issueId: 'dh-proxy-form-conflict',
        summary:
            '본문은 배우자도 대리인에 포함하지만, 첨부 위임장은 배우자 이외 대리인용이고 인감란만 있어요. 배우자도 이 양식을 내는지, 서명으로 위임할 때 어느 칸이나 서식을 쓰는지 확인이 필요해요.',
    },
    {
        noticeId: 'e15cb019-012f-4edb-9bcd-c760885c49bf',
        issueId: 'tg-history-conflict',
        summary:
            '무주택을 지켜야 하는 시작일이 본문은 신청일, 유의사항은 2월 2일 공고일로 달라요. 공고 후 신청 전에 집을 사거나 판 경우의 적용 기준만 확인이 필요해요.',
    },
    {
        noticeId: 'e15cb019-012f-4edb-9bcd-c760885c49bf',
        issueId: 'tg-proxy-form-conflict',
        summary:
            '본문은 배우자도 대리인에 포함하지만, 첨부 위임장은 배우자 이외 대리인용이고 인감란만 있어요. 배우자도 이 양식을 내는지, 서명으로 위임할 때 어느 칸이나 서식을 쓰는지 확인이 필요해요.',
    },
    {
        noticeId: 'e15cb019-012f-4edb-9bcd-c760885c49bf',
        issueId: 'tg-income-addition-conflict',
        summary:
            '150% 소득표를 넘는 경우, 1·2인 가구나 출산 자녀 가산을 추가로 받을 수 있는지 확인이 필요해요.',
    },
    {
        noticeId: '67ba01ef-0fb8-4ac0-b855-adc061b1f8ee',
        issueId: 'proxy_form_method',
        summary:
            '위임장은 배우자 이외 대리인용이고 인감란만 있어, 배우자가 대신 갈 때의 서류와 서명으로 위임하는 방법을 확인해야 해요. 인감증명서도 본문은 대리발급을 허용하지만 양식은 본인발급분을 요구해요.',
    },
    {
        noticeId: '7e24ebde-e0a4-4fe8-8ad1-ff267d1cee98',
        issueId: 'prebusiness-code-date',
        summary:
            '예비창업자의 사업자등록증은 12월 30일까지 낼 수 있지만, 주업종코드확인서를 언제 내야 하는지는 공고에 빠져 있어요.',
    },
    {
        noticeId: 'cbc84bbe-ade4-4d31-892d-913cf335af3e',
        issueId: 'child-document-scope',
        summary:
            '이번 모집은 소득·총자산을 심사하지 않지만, 서류표에는 소득 계산·소득·자산 가산용 임신·입양 증빙이 남아 있어요. 자동차의 자녀 가산도 안내되지 않아, 이 목적의 증빙을 내야 하는지 확인이 필요해요.',
    },
    {
        noticeId: '987a184e-505d-4a94-9487-b8bd8e0a1c56',
        issueId: 'selection-stage',
        summary:
            '2쪽은 서류 대상자·당첨자를 추첨한다고 하지만, 8~12쪽은 순위→배점→추첨으로 뽑는다고 해요. 어느 단계에서 전체를 추첨하고 어느 단계에서 동점자만 추첨하는지 확인이 필요해요.',
    },
    {
        noticeId: '33e9f845-e2c2-4f31-b981-9e9c5f537e05',
        issueId: 'car-child-one-conflict',
        summary:
            '소득 70% 적용 유형(보훈·북한이탈·1순위 장애인·시설 퇴소자) 중 3인 이상 가구이면서 가산 자녀가 1명이면, 자동차 한도가 표에는 54,510,000원, 다른 행·예시에는 49,960,000원으로 달라요. 차 값이 두 금액 사이인 경우 적용 한도를 확인해야 해요.',
    },
    {
        noticeId: '33e9f845-e2c2-4f31-b981-9e9c5f537e05',
        issueId: 'application-form-residence-label',
        summary:
            '옹진백령 모집인데 신청서 전입일 칸은 ‘정선군’으로 적혀 있어요. 신청 지역·거주 점수는 옹진군으로 확인됐으며, 그 칸을 어떻게 쓰거나 어떤 양식으로 바꿀지만 확인이 필요해요.',
    },
    {
        noticeId: '4e1d6d79-21c7-43b4-b119-5826332c02ef',
        issueId: 'car-child-one-conflict',
        summary:
            '소득 70% 적용 유형(보훈·북한이탈·1순위 장애인·시설 퇴소자) 중 3인 이상 가구이면서 가산 자녀가 1명이면, 자동차 한도가 표에는 54,510,000원, 다른 행·예시에는 49,960,000원으로 달라요. 차 값이 두 금액 사이인 경우 적용 한도를 확인해야 해요.',
    },
    {
        noticeId: '8d2a925c-f8f4-4267-8cdc-ee217264b625',
        issueId: 'residence-history-city',
        summary:
            '거주 점수는 대전 거주기간으로 매기지만, 초본 제출 안내에는 ‘공주시’라고 적혀 있어요. 등본만으로 대전 거주기간을 확인할 수 없을 때 초본을 내야 하는지 확인이 필요해요.',
    },
    {
        noticeId: 'fa6398ed-6af7-40b9-895f-6d24f326768c',
        issueId: 'age-boundary-date',
        summary:
            '공고일인 2026년 11월 26일에 만 65세 이상이어야 하지만, 출생일 안내는 1961년 11월 27일생도 포함해요. 1961년 11월 27일생의 신청 가능 여부만 확인이 필요해요.',
    },
    {
        noticeId: '836418b5-3936-4505-bea3-c23180f29e94',
        issueId: 'residence-source-conflict',
        summary:
            '10월 29일 공고일에 공급지역 밖에 주소를 둔 사람도 신청할 수 있는지, 첨부 공고문과 LH 상세 안내가 달라요. 11월 16일 마감 공지에도 설명이 없어 접수기관 확인이 필요해요.',
    },
    {
        noticeId: '9d43c8c3-370f-49ce-b0b9-c3e402a8627f',
        issueId: 'gwangju-hanam-green-student-age-boundary',
        summary:
            '대학생용 나이 배점에서 29·39·49세가 어느 구간에 포함되는지 빠져 있어요.',
    },
    {
        noticeId: '07b2fef1-44c1-45ab-a8d9-2e408f2e073c',
        issueId: 'visit-office-hours-uman2',
        summary:
            '우만2동의 11월 23~25일 점심시간이 LH 공고는 12:00~13:00, 동 공지는 13:00~14:00로 달라 이 시간대 방문 접수만 확인이 필요해요.',
    },
    {
        noticeId: '01c79a68-cc52-4c44-bec7-c142130c57af',
        issueId: 'IKSAN_WAIVER_FORM_NOTICE_DATE',
        summary:
            '11월 4일 모집에 첨부된 확약서가 이전 모집일인 10월 8일로 적혀 있어요. 날짜를 직접 고치기 전에 11월 모집용 서식과 본문 재계약 기준이 확약서에 어떻게 적용되는지 확인해야 해요.',
    },
    {
        noticeId: '787ae41c-78bc-4d0f-8385-b90ed054e7a8',
        issueId: 'visit-office-hours-wonju',
        summary:
            '11월 25~27일의 09:00~10:00와 17:00~18:00에도 방문 접수를 받는지 주소지 행정복지센터에 확인해야 해요.',
    },
    {
        noticeId: '27c472ab-be04-411f-af47-31bdb7f082c3',
        issueId: 'visit-office-hours-wonju',
        summary:
            '11월 25~27일의 09:00~10:00와 17:00~18:00에도 방문 접수를 받는지 주소지 행정복지센터에 확인해야 해요.',
    },
    {
        noticeId: 'cd7a9252-620c-468f-9874-7dcbd8b6bbbb',
        issueId: 'recruitment-total-header',
        summary:
            '모집표 머리글은 780명인데, 주택형별 인원을 합하면 210명으로 달라요. 주택형별 모집 인원은 LH 상세와 같으며, 전체 합계 표기만 확인이 필요해요.',
    },
    {
        noticeId: '551e2f60-fae9-4c3e-a282-76ad12ecfc72',
        issueId: 'renewal_acquisition_date',
        summary:
            '주택을 가진 사람의 1회 재계약 허용 기준이 ‘공고 전 취득’과 ‘최초 계약 전 취득’으로 달라요. 공고일부터 최초 계약 사이에 취득한 집의 재계약 가능 여부만 확인이 필요해요.',
    },
    {
        noticeId: 'a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4',
        issueId: 'reference-conflict',
        summary:
            '자격을 확인하는 날짜가 1쪽은 2025년 12월 1일 공고일, 2쪽은 신청일로 달라요.',
    },
    {
        noticeId: 'a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4',
        issueId: 'rank-place',
        summary:
            '거주기간 점수표의 지역명이 ‘000’으로 비어 있어, 어느 지역에 산 기간을 점수로 매기는지 확인이 필요해요.',
    },
    {
        noticeId: 'a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4',
        issueId: 'open-period',
        summary:
            '상시모집 시작일이 LH는 2025년 1월 1일, 마이홈은 2026년 1월 1일로 달라, 정확한 시작일과 현재 접수 여부를 확인해야 해요. 11월 13일 마감된 자격완화 모집은 별도 모집이에요.',
    },
    {
        noticeId: 'a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4',
        issueId: 'kimje-child-car-example-conflict',
        summary:
            '가산 자녀가 1명일 때 자동차 한도가 표에는 50,200,000원, 예문에는 41,830,000원으로 달라요. 자녀 1명 가산에 적용할 금액만 확인이 필요해요.',
    },
    {
        noticeId: 'd5c5d9eb-059d-4680-a6c3-91aa3951a8e3',
        issueId: 'jeonju-current-monetary-standard',
        summary:
            '상시모집 중 바뀐 소득·자산 기준을 적용한다고 하지만, 첨부에는 이전 기준만 있어요. 지금 적용할 소득·자산 금액과 시행일을 확인해야 해요.',
    },
];

function originalIssue(noticeId: string, issueId: string) {
    const issue = snapshot.notices
        .find((notice) => notice.id === noticeId)
        ?.issues.find((item) => item.id === issueId);
    if (!issue)
        throw new Error(`Missing reviewed issue: ${noticeId}/${issueId}`);
    return issue;
}

describe('reviewIssueSummary', () => {
    it('covers all 35 recorded issues without changing the originals', () => {
        const recordedKeys = snapshot.notices.flatMap((notice) =>
            notice.issues.map((issue) => `${notice.id}/${issue.id}`),
        );
        expect(recordedKeys).toHaveLength(35);
        expect(
            reviewedExamples
                .map((item) => `${item.noticeId}/${item.issueId}`)
                .sort(),
        ).toEqual(recordedKeys.sort());
        const before = structuredClone(snapshot);
        snapshot.notices.forEach((notice) =>
            notice.issues.forEach(reviewIssueSummary),
        );
        expect(snapshot).toEqual(before);
    });

    it.each(reviewedExamples)(
        'keeps the reviewed scope and reason for $noticeId / $issueId',
        ({ noticeId, issueId, summary }) => {
            expect(reviewIssueSummary(originalIssue(noticeId, issueId))).toBe(
                summary,
            );
        },
    );

    it('does not reuse a summary if the title changes', () => {
        const issue = originalIssue(
            '9d43c8c3-370f-49ce-b0b9-c3e402a8627f',
            'gwangju-hanam-green-student-age-boundary',
        );
        const result = reviewIssueSummary({
            ...issue,
            title: `새 안내 · ${issue.title}`,
        });
        expect(result).toContain('29·39·49세');
        expect(result).toContain('26~29세 미만');
        expect(result).not.toBe(
            '대학생용 나이 배점에서 29·39·49세가 어느 구간에 포함되는지 빠져 있어요.',
        );
    });

    it('preserves a changed number instead of returning an outdated summary', () => {
        const issue = originalIssue(
            'a99442a4-f4aa-4d9b-acfe-7e8c88b27cb4',
            'kimje-child-car-example-conflict',
        );
        const detail = issue.detail.replace('50,200,000원', '51,200,000원');
        expect(detail).not.toBe(issue.detail);
        const result = reviewIssueSummary({ ...issue, detail });
        expect(result).toContain('51,200,000원');
        expect(result).toContain('41,830,000원');
        expect(result).not.toContain('50,200,000원');
    });

    it('requires exact detail text including whitespace', () => {
        const issue = originalIssue(
            '9d43c8c3-370f-49ce-b0b9-c3e402a8627f',
            'gwangju-hanam-green-student-age-boundary',
        );
        const detail = `${issue.detail} `;
        const result = reviewIssueSummary({ ...issue, detail });
        expect(result).toContain('29·39·49세');
        expect(result).toContain('26~29세 미만');
    });

    it('keeps unknown reasons and uncertainty without guessing or truncating', () => {
        const detail =
            '현재 자료만으로는 적용 금액을 알 수 없어요. 기관 확인이 필요해요.\n새 공식 자료가 아직 없다는 사실도 그대로 보여줘요.';
        expect(reviewIssueSummary({ title: '새 확인 사유', detail })).toBe(
            detail,
        );
    });

    it('uses the original title when no detail was provided', () => {
        expect(
            reviewIssueSummary({
                title: '접수 시간이 아직 정해지지 않았어요.',
                detail: '',
            }),
        ).toBe('접수 시간이 아직 정해지지 않았어요.');
    });
});
