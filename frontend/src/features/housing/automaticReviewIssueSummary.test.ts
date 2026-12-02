import { describe, expect, it } from 'vitest';
import { automaticReviewIssueSummary } from './automaticReviewIssueSummary';

describe('automaticReviewIssueSummary', () => {
    it('extracts the new conflict and its audience without review boilerplate', () => {
        const result = automaticReviewIssueSummary({
            title: '방문 마감 확인 필요',
            detail: '공식 공고와 첨부 자료를 대조했습니다. 방문 접수 마감이 본문에는 17:00, 첨부에는 18:00로 서로 다르게 기재되어 있습니다. 해당 차이는 2027.02.15. 방문 접수자에게만 적용됩니다. 확인된 서류는 계속 준비할 수 있습니다.',
        });
        expect(result).toBe(
            '방문 접수 마감이 본문에는 17:00, 첨부에는 18:00로 서로 다르게 적혀 있어요. 해당 차이는 2027.02.15. 방문 접수자에게만 적용돼요.',
        );
    });

    it.each(['강릉', '청주', '제주'])(
        'handles new regions and thresholds without a notice-specific catalog: %s',
        (region) => {
            const result = automaticReviewIssueSummary({
                title: '새 소득 기준 확인',
                detail: `공식 원문을 확인했습니다. ${region}의 청년 1인 가구에만 해당합니다. 소득 한도가 150.5%와 160.5%로 서로 상이합니다. 다른 조건과 서류는 확인됐어요.`,
            });
            expect(result).toContain(`${region}의 청년 1인 가구에만 해당해요.`);
            expect(result).toContain('150.5%와 160.5%로 서로 달라요.');
            expect(result).not.toContain('공식 원문을 확인');
            expect(result).not.toContain('다른 조건과 서류');
        },
    );

    it('keeps dates, decimal values, money and times intact', () => {
        const detail =
            '2027.01.03. 이후 출생 자녀 1명인 경우에만 해당합니다. 50,200,000원과 51,200,000원, 10.5%와 11.5%가 서로 다릅니다. 2027.02.15. 09:30~17:30의 접수 여부도 미정입니다.';
        const result = automaticReviewIssueSummary({
            title: '새 기준',
            detail,
        });
        expect(result.match(/\d[\d.,:%~]*/gu)).toEqual(
            detail.match(/\d[\d.,:%~]*/gu),
        );
        expect(result).toContain('경우에만 해당해요.');
        expect(result).toContain('접수 여부도 아직 정해지지 않았어요.');
    });

    it('keeps preceding scope and trailing exclusions even beyond two sentences', () => {
        const result = automaticReviewIssueSummary({
            title: '차량 한도 확인',
            detail: '소득 70% 유형 중 3인 이상 가구에만 해당합니다. 표의 54,510,000원과 예문의 49,960,000원이 서로 다릅니다. 출생 가산 자녀가 1명인 경우만 확인이 필요합니다. 자녀 2명 이상과 기본 한도에는 이 차이를 적용하지 않습니다.',
        });
        for (const text of [
            '소득 70%',
            '3인 이상',
            '54,510,000원',
            '49,960,000원',
            '자녀가 1명인 경우만',
            '자녀 2명 이상',
            '적용하지 않아요',
        ])
            expect(result).toContain(text);
    });

    it('retains actual criteria after generated conflict introductions', () => {
        const result = automaticReviewIssueSummary({
            title: '소득 한도 확인 필요',
            detail: '공식 자료의 아래 안내가 서로 다릅니다. 기관 확인이 필요합니다.\n본문: 1인 가구 150%\n첨부: 1인 가구 170%\n예외 대상에게는 적용하지 않습니다.',
        });
        expect(result).toContain('본문: 1인 가구 150%');
        expect(result).toContain('첨부: 1인 가구 170%');
        expect(result).toContain('예외 대상에게는 적용하지 않아요.');
    });

    it('keeps the document named only in the title along with both submission scopes', () => {
        const result = automaticReviewIssueSummary({
            title: '가족관계증명서 제출 범위 확인 필요',
            detail: '공식 자료의 제출 목록 또는 대상이 서로 다릅니다.\n본문: 배우자가 외국인이면 필수\n첨부: 모든 신청자 필수',
        });
        expect(result).toContain('가족관계증명서');
        expect(result).toContain('배우자가 외국인이면 필수');
        expect(result).toContain('모든 신청자 필수');
    });

    it.each([
        '공통으로 확인된 10:00~15:00는 안내하고, 그 밖의 엇갈리는 시간대만 확인합니다.',
        '2027.02.15. 제주시 접수처의 09:00~10:00 접수 여부를 확인해 주세요.',
        '본문은 복학 후 3개월 이내, 각서는 6개월 이내로 안내합니다. 기한은 확인이 필요합니다.',
        '본문은 대리발급을 허용하고 서식은 본인발급분을 요구합니다. 대리발급 증명서를 쓸 때만 확인이 필요합니다.',
        '소득요건은 배제하지만 임신·입양 서류가 면제되는 것은 아닙니다. 제출 범위는 확인이 필요합니다.',
        '계약일은 미정이며 조기 중단 가능성이 있습니다. 접수 종료로 확정하지 않습니다.',
        '일반 가족관계 증빙은 필요합니다. 가산점용 서류의 제출 대상만 확인이 필요합니다.',
    ])(
        'does not broaden exceptions, negate requirements or invent certainty: %s',
        (detail) => {
            const result = automaticReviewIssueSummary({
                title: '새 확인 사유',
                detail,
            });
            expect(result.match(/\d[\d.,:%~]*/gu)).toEqual(
                detail.match(/\d[\d.,:%~]*/gu),
            );
            expect(result).not.toContain('확인됐어요');
            expect(result).not.toContain('신청할 수 없어요');
            expect(result.split(/[.!?]\s+/u)).toHaveLength(
                detail.split(/[.!?]\s+/u).length,
            );
        },
    );

    it('leaves quoted source wording, URLs and file names unchanged', () => {
        const detail =
            '“금액이 상이합니다.”와 ‘확정되지 않았습니다.’라는 원문을 확인해 주세요. https://example.org/2027.01.03.pdf 금액이 없습니다.';
        const result = automaticReviewIssueSummary({
            title: '원문 확인',
            detail,
        });
        expect(result).toContain('“금액이 상이합니다.”');
        expect(result).toContain('‘확정되지 않았습니다.’');
        expect(result).toContain('https://example.org/2027.01.03.pdf');
        expect(result).toContain('금액이 없어요.');
    });

    it('does not select the title or truncate a reason that cannot safely be shortened', () => {
        const detail =
            '범위를 알 수 없어요. 기관의 안내가 아직 없어요. 이외의 상황은 추가 자료가 필요해요.';
        expect(
            automaticReviewIssueSummary({ title: '확인 필요', detail }),
        ).toBe(detail);
    });

    it('does not remove a qualified or numeric verification sentence', () => {
        const detail =
            '다른 서류는 2027.01.03. 이후 확인됐어요. 별도 접수 여부는 확인이 필요해요.';
        expect(
            automaticReviewIssueSummary({ title: '확인 필요', detail }),
        ).toBe(detail);
    });

    it('uses the original title only when the detail is empty', () => {
        expect(
            automaticReviewIssueSummary({
                title: '기관 안내 대기',
                detail: '  ',
            }),
        ).toBe('기관 안내 대기');
        expect(
            automaticReviewIssueSummary({
                title: '방문 접수 시간 확인 필요',
                detail: '',
            }),
        ).toBe('방문 접수 시간 확인이 필요해요');
    });

    it('preserves the round and desk named only in a schedule title', () => {
        const result = automaticReviewIssueSummary({
            title: '2순위 가온동 현장 접수 마감 확인 필요',
            detail: '공식 자료에 기재된 날짜 또는 시각이 서로 다릅니다.\n본문: 2027.01.03. 17:00\n추가 공지: 2027.01.03. 18:00',
        });
        expect(result).toContain('2순위 가온동 현장 접수 마감');
        expect(result).toContain('자료마다 날짜나 시각이 달라요.');
        expect(result).toContain('본문: 2027.01.03. 17:00');
        expect(result).toContain('추가 공지: 2027.01.03. 18:00');
    });

    it('preserves a condition audience named only in the title', () => {
        const detail =
            '공식 자료에 서로 다른 기준이 있습니다.\n본문: 150%\n별표: 170%';
        const result = automaticReviewIssueSummary({
            title: '청년 소득 기준 기관 확인 필요',
            detail,
        });
        expect(result).toContain('청년 소득 기준:');
        expect(result).toContain('본문: 150%');
        expect(result).toContain('별표: 170%');
        expect(
            automaticReviewIssueSummary({ title: '기관 확인 필요', detail }),
        ).not.toContain('기관 확인 필요:');
    });

    it('does not rewrite an ending inside a reported clause', () => {
        const detail =
            '적용 기준이 명확하지 않다는 안내가 있어요. 이 경우만 기관에 확인해 주세요.';
        expect(
            automaticReviewIssueSummary({ title: '기준 확인 필요', detail }),
        ).toContain('명확하지 않다는 안내');
    });
});
