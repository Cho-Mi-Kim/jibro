import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider } from '../auth/SessionProvider';
import { api } from '../housing/api';
import type { User } from '../housing/types';
import { memberApi } from './memberApi';
import { RegionOnboarding, RegionSettings } from './RegionSettings';

const member: User = {
    id: 'one',
    name: '새 회원',
    email: 'test@example.invalid',
    role: 'USER',
    preferredRegions: [],
    regionPromptPending: true,
};
beforeEach(() => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.spyOn(api, 'me').mockResolvedValue({ ...member });
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
        configurable: true,
        value: vi.fn(function (this: HTMLDialogElement) {
            this.open = true;
        }),
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
        configurable: true,
        value: vi.fn(function (this: HTMLDialogElement) {
            this.open = false;
        }),
    });
    vi.spyOn(memberApi, 'regions').mockImplementation(
        async ({ regions: preferredRegions }) => ({
            ...member,
            preferredRegions,
            regionPromptPending: false,
        }),
    );
});
afterEach(() => vi.restoreAllMocks());
function mount(settings = false) {
    const client = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={['/my']}>
                <SessionProvider>
                    {settings ? <RegionSettings /> : <RegionOnboarding />}
                </SessionProvider>
            </MemoryRouter>
        </QueryClientProvider>,
    );
    return { client, user: userEvent.setup() };
}
it('lets a new member skip once and keeps the unfiltered preference', async () => {
    const { client, user } = mount();
    await user.click(
        await screen.findByRole('button', { name: '나중에 할게요' }),
    );
    await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(memberApi.regions).toHaveBeenCalledWith(
        { regions: [] },
        expect.anything(),
    );
    expect(client.getQueryData<User>(['session'])?.preferredRegions).toEqual(
        [],
    );
});
it('sets several regions in onboarding and updates the active account', async () => {
    const { client, user } = mount();
    await user.click(
        await screen.findByRole('button', { name: '관심 지역 설정' }),
    );
    await user.click(screen.getByRole('checkbox', { name: '대구' }));
    await user.click(screen.getByRole('checkbox', { name: '경북' }));
    expect(
        screen.getByRole('checkbox', { name: '새 공고 알림 받기' }),
    ).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: '선택한 지역 저장' }));
    await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(client.getQueryData<User>(['session'])?.preferredRegions).toEqual([
        '대구',
        '경북',
    ]);
    expect(memberApi.regions).toHaveBeenCalledWith(
        { regions: ['대구', '경북'], enableNewNoticeAlerts: false },
        expect.anything(),
    );
});

it('saves regions and opted-in alerts together, retaining both choices after a failed save', async () => {
    const original = vi.mocked(memberApi.regions).getMockImplementation()!;
    vi.mocked(memberApi.regions)
        .mockRejectedValueOnce(new Error('잠시 후 다시 시도해 주세요.'))
        .mockImplementation(original);
    const { client, user } = mount();
    const invalidation = vi.spyOn(client, 'invalidateQueries');
    await user.click(
        await screen.findByRole('button', { name: '관심 지역 설정' }),
    );
    await user.click(
        screen.getByRole('checkbox', { name: '새 공고 알림 받기' }),
    );
    expect(
        screen.getByRole('button', { name: '지역·알림 함께 저장' }),
    ).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: '경기' }));
    await user.click(
        screen.getByRole('button', { name: '지역·알림 함께 저장' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
        '잠시 후 다시 시도',
    );
    expect(screen.getByRole('checkbox', { name: '경기' })).toBeChecked();
    expect(
        screen.getByRole('checkbox', { name: '새 공고 알림 받기' }),
    ).toBeChecked();
    expect(client.getQueryData<User>(['session'])?.regionPromptPending).toBe(
        true,
    );
    await user.click(
        screen.getByRole('button', { name: '지역·알림 함께 저장' }),
    );
    await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(memberApi.regions).toHaveBeenLastCalledWith(
        { regions: ['경기'], enableNewNoticeAlerts: true },
        expect.anything(),
    );
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ['alerts', 'one'] });
});

it('does not enable alerts when skipping after ticking the option', async () => {
    const { user } = mount();
    await user.click(
        await screen.findByRole('button', { name: '관심 지역 설정' }),
    );
    await user.click(screen.getByRole('checkbox', { name: '경기' }));
    await user.click(
        screen.getByRole('checkbox', { name: '새 공고 알림 받기' }),
    );
    await user.click(screen.getByRole('button', { name: '나중에 할게요' }));
    await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(memberApi.regions).toHaveBeenCalledWith(
        { regions: [] },
        expect.anything(),
    );
});
it('keeps the prompt and selected regions when saving fails', async () => {
    vi.mocked(memberApi.regions).mockRejectedValue(new Error('저장 실패'));
    const { user } = mount();
    await user.click(
        await screen.findByRole('button', { name: '나중에 할게요' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('저장 실패');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
});
it('can clear all regions from settings', async () => {
    vi.mocked(api.me).mockResolvedValue({
        ...member,
        preferredRegions: ['경기'],
        regionPromptPending: false,
    });
    const { client, user } = mount(true);
    expect(await screen.findByRole('checkbox', { name: '경기' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: '선택 해제' }));
    await user.click(screen.getByRole('button', { name: '관심 지역 저장' }));
    await waitFor(() =>
        expect(
            client.getQueryData<User>(['session'])?.preferredRegions,
        ).toEqual([]),
    );
});
it('does not prompt trial accounts', async () => {
    vi.mocked(api.me).mockResolvedValue({ ...member, trial: true });
    const { client } = mount();
    await waitFor(() => expect(client.getQueryData(['session'])).toBeTruthy());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
