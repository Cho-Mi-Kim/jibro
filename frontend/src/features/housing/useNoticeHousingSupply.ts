import { useQuery } from '@tanstack/react-query';
import {
    noticeHousingSupply,
    type NoticeHousingSupplyData,
} from './noticeHousingSupplyApi';
import type { Notice } from './types';

export interface NoticeHousingSupplyState {
    data?: NoticeHousingSupplyData;
    loading: boolean;
    failed: boolean;
    retry: () => void;
}

/** Supply images and prices are fetched only for the summary, never for list cards. */
export function useNoticeHousingSupply(
    notice: Notice | undefined,
    active: boolean,
): NoticeHousingSupplyState {
    const noticeId = notice?.id ?? '';
    const query = useQuery({
        queryKey: [
            'notice-housing-supply',
            noticeId,
            notice?.version,
            notice?.collectedAt,
        ],
        queryFn: async () => {
            const data = await noticeHousingSupply(noticeId);
            if (data.noticeId !== noticeId)
                throw new Error('주택형 정보를 다시 불러와 주세요.');
            return data;
        },
        enabled: !!notice && active,
        staleTime: 60_000,
        retry: 1,
        // Give a background collection time to finish without polling indefinitely.
        refetchInterval: (query) =>
            active &&
            query.state.data?.state === 'PENDING' &&
            query.state.dataUpdateCount < 8
                ? 15_000
                : false,
    });
    return {
        data: query.data,
        loading: !!notice && active && query.isPending,
        failed: query.isError,
        retry: () => void query.refetch(),
    };
}
