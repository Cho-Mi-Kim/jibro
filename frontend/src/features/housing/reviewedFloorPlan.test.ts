import { describe, expect, it } from 'vitest';
import { resolveFloorPlan } from './reviewedFloorPlan';
import type { HousingSupplyUnit } from './noticeHousingSupplyApi';

const unit: HousingSupplyUnit = {
    id: 'suwon-14a',
    housingName: '수원당수 A-1블록 행복주택',
    housingType: '14A(대학생,청년) · 대학생·소득 없는 청년',
    exclusiveAreaM2: 14.91,
    deposit: null,
    monthlyRent: null,
    floorPlanUrl: 'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=46462985',
};

describe('공식 팸플릿의 검토한 고해상도 평면도', () => {
    it('현재 파일·단지·형·면적이 일치할 때 같은 도면의 선명한 원본을 쓴다', () => {
        const plan = resolveFloorPlan(unit)!;
        expect(plan.imageUrl).toContain('suwon-dangsu-a1-14a');
        expect(plan.originalUrl).toBe(
            'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=50981426#page=7',
        );
        expect(
            resolveFloorPlan({
                ...unit,
                housingType: '26D(청년)',
                exclusiveAreaM2: 26.88,
                floorPlanUrl:
                    'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=46462989',
            })?.originalUrl,
        ).toContain('#page=10');
    });

    it.each([
        { housingName: '수원당수 A-2블록 행복주택' },
        { housingType: '14B(청년)' },
        { exclusiveAreaM2: 14.92 },
        {
            floorPlanUrl:
                'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=1234',
        },
    ])(
        '다른 단지·형·면적·변경된 공식 파일을 이전 도면으로 대체하지 않는다: %j',
        (change) => {
            const current = { ...unit, ...change };
            expect(resolveFloorPlan(current)).toEqual({
                imageUrl: current.floorPlanUrl,
                originalUrl: current.floorPlanUrl,
            });
        },
    );

    it.each([null, 'https://example.com/plan.png', 'javascript:alert(1)'])(
        '허용되지 않은 이미지 출처는 사용하지 않는다: %s',
        (floorPlanUrl) => {
            expect(resolveFloorPlan({ ...unit, floorPlanUrl })).toBeNull();
        },
    );
});
