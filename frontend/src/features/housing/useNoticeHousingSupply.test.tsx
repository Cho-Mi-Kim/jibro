import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useNoticeHousingSupply } from './useNoticeHousingSupply';
import { noticeHousingSupply } from './noticeHousingSupplyApi';
import type { Notice } from './types';

vi.mock('./noticeHousingSupplyApi', () => ({ noticeHousingSupply: vi.fn() }));
const clients: QueryClient[] = [];
afterEach(() => {
    clients.splice(0).forEach((client) => client.clear());
    vi.resetAllMocks();
});
const first = { id: 'first', version: 1, collectedAt: '2026-12-02' } as Notice;
function mount(active = true) {
    const client = new QueryClient();
    clients.push(client);
    return renderHook(
        ({ notice, active }: { notice: Notice | undefined; active: boolean }) =>
            useNoticeHousingSupply(notice, active),
        {
            initialProps: { notice: first as Notice | undefined, active },
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        },
    );
}
const available = {
    noticeId: 'first',
    state: 'AVAILABLE' as const,
    checkedAt: '2026-12-02T01:00:00Z',
    sourceUrl: 'https://apply.lh.or.kr/notice',
    units: [],
};
describe('주택형 정보 조회 경계', () => {
    it('핵심 요약을 열 때만 조회하고 다른 탭에서는 추가 요청하지 않는다', async () => {
        vi.mocked(noticeHousingSupply).mockResolvedValue(available);
        const hook = mount(false);
        expect(noticeHousingSupply).not.toHaveBeenCalled();
        hook.rerender({ notice: first, active: true });
        await waitFor(() =>
            expect(hook.result.current.data).toEqual(available),
        );
        hook.rerender({ notice: first, active: false });
        expect(noticeHousingSupply).toHaveBeenCalledTimes(1);
    });
    it('다른 공고로 이동하면 이전 공고의 이미지와 가격을 보여주지 않는다', async () => {
        vi.mocked(noticeHousingSupply)
            .mockResolvedValueOnce(available)
            .mockImplementationOnce(() => new Promise(() => {}));
        const hook = mount();
        await waitFor(() =>
            expect(hook.result.current.data).toEqual(available),
        );
        hook.rerender({ notice: { ...first, id: 'second' }, active: true });
        expect(hook.result.current.data).toBeUndefined();
        expect(hook.result.current.loading).toBe(true);
    });
    it('원문 재수집으로 갱신되면 예전 공급정보 대신 새 정보를 조회한다', async () => {
        vi.mocked(noticeHousingSupply)
            .mockResolvedValueOnce(available)
            .mockResolvedValueOnce({ ...available, state: 'PENDING' });
        const hook = mount();
        await waitFor(() =>
            expect(hook.result.current.data).toEqual(available),
        );
        hook.rerender({
            notice: { ...first, collectedAt: '2026-12-03' },
            active: true,
        });
        expect(hook.result.current.data).toBeUndefined();
        await waitFor(() =>
            expect(hook.result.current.data?.state).toBe('PENDING'),
        );
        expect(noticeHousingSupply).toHaveBeenCalledTimes(2);
    });
    it('다른 공고의 응답은 표시하지 않고 재시도 뒤 오류로 남긴다', async () => {
        vi.mocked(noticeHousingSupply).mockResolvedValue({
            ...available,
            noticeId: 'wrong',
        });
        const hook = mount();
        await waitFor(() => expect(hook.result.current.failed).toBe(true), {
            timeout: 2500,
        });
        expect(hook.result.current.data).toBeUndefined();
    });
});
