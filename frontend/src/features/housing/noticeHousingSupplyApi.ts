import { call } from '../../shared/api/transport';
import type { Evidence } from './types';

export interface HousingSupplyUnit {
    id: string;
    housingName: string;
    housingType: string;
    exclusiveAreaM2: number;
    deposit: string | null;
    monthlyRent: string | null;
    floorPlanUrl: string | null;
    priceEvidence?: Evidence | null;
}

export interface NoticeHousingSupplyData {
    noticeId: string;
    checkedAt: string | null;
    state: 'AVAILABLE' | 'PENDING' | 'UNAVAILABLE';
    sourceUrl: string | null;
    units: HousingSupplyUnit[];
}

export function noticeHousingSupply(noticeId: string) {
    return call<NoticeHousingSupplyData>(
        '/notices/' + encodeURIComponent(noticeId) + '/housing-supply',
    );
}
