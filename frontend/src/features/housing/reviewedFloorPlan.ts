import { safeUrl } from '../../shared/ui/helpers';
import type { HousingSupplyUnit } from './noticeHousingSupplyApi';
import plan14A from './floorPlans/suwon-dangsu-a1-14a.png';
import plan26D from './floorPlans/suwon-dangsu-a1-26d.png';

// Official brochure renderings, checked against the current LH unit image.
// Source pages, hashes and reproduction coordinates: floorPlans/sources.json.
const reviewedPlans = [
    { fileId: '46462985', type: '14A', area: 14.91, image: plan14A, page: 7 },
    { fileId: '46462989', type: '26D', area: 26.88, image: plan26D, page: 10 },
];

export function resolveFloorPlan(unit: HousingSupplyUnit) {
    const original = unit.floorPlanUrl;
    if (!original || !safeUrl(original)) return null;
    const url = new URL(original);
    const fileId = url.searchParams.get('fileid') ?? '';
    if (
        url.hostname !== 'apply.lh.or.kr' ||
        url.pathname !== '/lhapply/lhFile.do' ||
        !/^[0-9]{1,20}$/.test(fileId)
    )
        return null;
    const type = unit.housingType.match(/^[0-9]+[A-Z]?(?=[\s(·]|$)/)?.[0];
    const reviewed =
        unit.housingName === '수원당수 A-1블록 행복주택'
            ? reviewedPlans.find(
                  (plan) =>
                      plan.fileId === fileId &&
                      plan.type === type &&
                      plan.area === unit.exclusiveAreaM2,
              )
            : undefined;
    return {
        imageUrl: reviewed?.image ?? original,
        originalUrl: reviewed
            ? `https://apply.lh.or.kr/lhapply/lhFile.do?fileid=50981426#page=${reviewed.page}`
            : original,
    };
}
