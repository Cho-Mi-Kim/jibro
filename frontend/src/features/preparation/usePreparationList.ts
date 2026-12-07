import { useQuery } from '@tanstack/react-query';
import { useSession } from '../auth/useSession';
import { api } from '../housing/api';
import { memberApi } from '../member/memberApi';

export function usePreparationList(enabled = true) {
    const { user } = useSession();
    return useQuery({
        queryKey: ['preparations', user?.id],
        queryFn: api.preparations,
        enabled: !!user && enabled,
        staleTime: 15_000,
    });
}

export function useArchivedPreparations() {
    const { user } = useSession();
    return useQuery({
        queryKey: ['archive', user?.id],
        queryFn: memberApi.archive,
        enabled: !!user,
    });
}
