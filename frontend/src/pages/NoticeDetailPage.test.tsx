import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { NoticeDetailPage } from './NoticeDetailPage';
import { api } from '../features/housing/api';
import { useSession } from '../features/auth/useSession';
import { NoticeVisits, type Visits } from '../features/housing/NoticeListVisit';
import type { Notice } from '../features/housing/types';

vi.mock('../features/housing/api', () => ({ api: { notice: vi.fn() } }));
vi.mock('../features/auth/useSession', () => ({ useSession: vi.fn() }));
vi.mock('../features/housing/useNoticeSourceInformation', () => ({
    useNoticeSourceInformation: () => ({ loading: false }),
}));
vi.mock('../features/housing/useNoticeHousingSupply', () => ({
    useNoticeHousingSupply: () => ({ loading: false }),
}));
vi.mock('../features/preparation/usePreparationList', () => ({
    usePreparationList: () => ({ data: [] }),
}));
vi.mock('../features/preparation/usePreparationRecord', () => ({
    usePreparationRecord: () => ({ data: undefined }),
}));
vi.mock('../features/housing/NoticeDetailOverview', () => ({
    NoticeDetailOverview: ({ notice }: { notice: Notice }) => (
        <h2>{notice.title}</h2>
    ),
}));
vi.mock('../features/housing/NoticeCorrectionBanner', () => ({
    NoticeCorrectionBanner: () => null,
}));
vi.mock('../features/housing/NoticeDetailActions', () => ({
    NoticeDetailActions: () => null,
    NoticeResources: () => null,
}));
vi.mock('../features/housing/NoticeDetailContent', () => ({
    NoticeDetailContent: ({ tab }: { tab: string }) => <p>상세 {tab}</p>,
}));
vi.mock('../features/member/SavedNotices', () => ({ Bookmark: () => null }));
vi.mock('../features/housing/ShareNotice', () => ({ ShareNotice: () => null }));

const title = '확인이 필요한 항목이 있어요';
const evidence = {
    label: '공식 공고 보기',
    url: 'https://apply.lh.or.kr/notice',
    checkedAt: '2026-12-02',
};
function notice(id = 'first'): Notice {
    return {
        id,
        title: `${id} 공고`,
        agency: 'LH',
        region: '충북',
        type: '국민임대',
        status: 'OPEN',
        startDate: null,
        endDate: null,
        publishedDate: null,
        attachments: [],
        summary: '확인된 준비 안내',
        version: 1,
        guideVersion: 1,
        guideState: 'AVAILABLE',
        canStart: true,
        evidence,
        questions: [],
        documents: [],
        reviewIssues: [
            {
                id: 'total',
                area: 'CONDITION',
                title: '모집 인원 합계',
                detail: '표 머리글은 780명, 주택형별 합계는 210명으로 달라요.',
                questionIds: ['recruitment-total'],
                documentIds: [],
                evidence: [evidence],
            },
            {
                id: 'deadline',
                area: 'SCHEDULE',
                title: '방문 접수 마감 시각',
                detail: '마지막 날의 마감 시각을 접수처에 확인해 주세요.',
                questionIds: [],
                documentIds: [],
                evidence: [{ ...evidence, label: '접수처 공식 안내' }],
            },
        ],
    };
}
const dialogMethods = Object.fromEntries(
    ['showModal', 'close'].map((name) => [
        name,
        Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    ]),
);
const clients: QueryClient[] = [];
beforeEach(() => {
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: false })),
    );
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe = vi.fn();
            unobserve = vi.fn();
            disconnect = vi.fn();
        },
    );
    vi.mocked(api.notice).mockImplementation(async (id) => notice(id));
    vi.mocked(useSession).mockReturnValue({
        user: null,
        loading: false,
        error: null,
        refresh: async () => {},
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
        configurable: true,
        value: function (this: HTMLDialogElement) {
            this.open = true;
            this.querySelector<HTMLButtonElement>('button')?.focus();
        },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
        configurable: true,
        value: function (this: HTMLDialogElement) {
            this.open = false;
            this.dispatchEvent(new Event('close'));
        },
    });
});
afterEach(() => {
    clients.splice(0).forEach((client) => client.clear());
    for (const [name, descriptor] of Object.entries(dialogMethods)) {
        if (descriptor)
            Object.defineProperty(
                HTMLDialogElement.prototype,
                name,
                descriptor,
            );
        else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
    vi.restoreAllMocks();
});
function mount() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    clients.push(client);
    const visits: Visits = { lists: new Map(), details: new Map() };
    function Tree() {
        return (
            <QueryClientProvider client={client}>
                <MemoryRouter initialEntries={['/notices/first']}>
                    <NoticeVisits.Provider value={visits}>
                        <Link to="/notices/second">다른 공고로 이동</Link>
                        <Routes>
                            <Route
                                path="/notices/:noticeId"
                                element={<NoticeDetailPage />}
                            />
                            <Route
                                path="/notices"
                                element={
                                    <Link to="/notices/first">
                                        공고 자세히 보기
                                    </Link>
                                }
                            />
                        </Routes>
                    </NoticeVisits.Provider>
                </MemoryRouter>
            </QueryClientProvider>
        );
    }
    const view = render(<Tree />);
    return { ...view, client, rerenderSession: () => view.rerender(<Tree />) };
}
async function openedDialog() {
    return screen.findByRole('dialog', { name: title });
}

describe('공고 상세 확인 필요 사유 팝업', () => {
    it('새로 수집된 미등록 사유도 숫자·적용 대상을 남겨 자동 요약하고 펼치면 원문을 보여준다', async () => {
        const detail =
            '공식 공고와 첨부 자료를 대조했습니다. 방문 접수 마감이 본문에는 17:00, 첨부에는 18:00로 서로 다르게 기재되어 있습니다. 해당 차이는 2027.02.15. 방문 접수자에게만 적용됩니다. 확인된 서류는 계속 준비할 수 있습니다.';
        vi.mocked(api.notice).mockResolvedValue({
            ...notice(),
            reviewIssues: [
                {
                    ...notice().reviewIssues![0],
                    id: 'new-collected-issue',
                    title: '방문 접수 마감 시각 확인 필요',
                    detail,
                },
            ],
        });
        mount();
        const dialog = await openedDialog();
        const summary = dialog.querySelector('strong')!.textContent!;
        expect(summary).toContain('17:00');
        expect(summary).toContain('18:00');
        expect(summary).toContain('2027.02.15.');
        expect(summary).toContain('방문 접수자에게만');
        expect(summary).not.toContain('공식 공고와 첨부 자료를 대조했습니다.');
        expect(summary.length).toBeLessThan(detail.length);
        expect(within(dialog).getByText(detail)).not.toBeVisible();
        await userEvent.click(
            within(dialog).getByText('자세한 설명·공식 근거'),
        );
        expect(within(dialog).getByText(detail)).toBeVisible();
    });

    it('대학생 나이 배점에서 빠진 29·39·49세 구간을 짧게 알리고 원래 검수 설명은 펼쳤을 때 보인다', async () => {
        const detail =
            '공식PDF9쪽 대학생용26A 표는26~29세 미만,30~39세 미만,40~49세 미만으로 표시하여29·39·49세의 적용 구간이 명확하지 않다. 범위를 임의로 이상/이하로 바꾸지 않고 해당 경계만 기관 확인 필요로 분리한다.';
        vi.mocked(api.notice).mockResolvedValue({
            ...notice(),
            reviewIssues: [
                {
                    ...notice().reviewIssues![0],
                    id: 'gwangju-hanam-green-student-age-boundary',
                    title: '대학생용 나이 배점의29·39·49세 경계',
                    detail,
                },
            ],
        });
        mount();
        const dialog = await openedDialog();
        expect(
            within(dialog).getByText(
                '대학생용 나이 배점에서 29·39·49세가 어느 구간에 포함되는지 빠져 있어요.',
            ),
        ).toBeVisible();
        expect(within(dialog).getByText(detail)).not.toBeVisible();
        await userEvent.click(
            within(dialog).getByText('자세한 설명·공식 근거'),
        );
        expect(within(dialog).getByText(detail)).toBeVisible();
        expect(
            within(dialog).getByRole('link', { name: '공식 공고 보기' }),
        ).toHaveAttribute('href', evidence.url);
    });

    it('구체적인 사유를 먼저 보여주고 공식 근거는 펼쳐 확인하며 닫으면 선택 탭으로 포커스를 돌린다', async () => {
        const original = notice();
        vi.mocked(api.notice).mockResolvedValue(original);
        const snapshot = structuredClone(original);
        const { container } = mount();
        const dialog = await openedDialog();
        expect(
            within(dialog).getByText(original.reviewIssues![0].detail),
        ).toBeVisible();
        expect(
            within(dialog).getByText(
                '마지막 날의 마감 시각을 접수처에 확인해요.',
            ),
        ).toBeVisible();
        expect(
            within(dialog).getByText(original.reviewIssues![1].detail),
        ).not.toBeVisible();
        within(dialog)
            .getAllByRole('link')
            .forEach((link) => {
                expect(link).not.toBeVisible();
            });
        expect(
            Array.from(dialog.querySelectorAll('details')).every(
                (item) => !item.open,
            ),
        ).toBe(true);
        await userEvent.click(
            within(dialog).getAllByText('자세한 설명·공식 근거')[0],
        );
        expect(
            within(dialog).getByRole('link', { name: '공식 공고 보기' }),
        ).toHaveAttribute('href', evidence.url);
        expect(
            container
                .querySelector('[data-notice-detail-scroll]')
                ?.contains(dialog),
        ).toBe(false);
        expect(document.documentElement.style.overflow).toBe('hidden');
        await userEvent.click(
            within(dialog).getByRole('button', { name: '확인 후 상세 보기' }),
        );
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.documentElement.style.overflow).toBe('');
        expect(screen.getByRole('tab', { selected: true })).toHaveFocus();
        expect(original).toEqual(snapshot);
    });

    it('닫은 뒤 같은 공고의 탭 이동·뒤로 탭 이동·데이터 갱신에는 다시 열리지 않는다', async () => {
        const user = userEvent.setup();
        const { client } = mount();
        await user.click(
            within(await openedDialog()).getByRole('button', { name: '닫기' }),
        );
        const tabs = screen.getAllByRole('tab');
        await user.click(tabs[1]);
        await user.click(tabs[0]);
        await act(async () => {
            await client.invalidateQueries({ queryKey: ['notice', 'first'] });
        });
        expect(api.notice).toHaveBeenCalledTimes(2);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByRole('tab', { selected: true })).toBe(tabs[0]);
    });

    it('다른 공고로 들어가거나 목록에서 같은 공고에 다시 들어오면 표시한다', async () => {
        const user = userEvent.setup();
        mount();
        await user.click(
            within(await openedDialog()).getByRole('button', { name: '닫기' }),
        );
        await user.click(
            screen.getByRole('link', { name: '다른 공고로 이동' }),
        );
        await user.click(
            within(await openedDialog()).getByRole('button', { name: '닫기' }),
        );
        expect(
            screen.getByRole('heading', { name: 'second 공고' }),
        ).toBeVisible();
        await user.click(screen.getByRole('link', { name: '공고 목록 보기' }));
        await user.click(
            screen.getByRole('link', { name: '공고 자세히 보기' }),
        );
        expect(await openedDialog()).toBeVisible();
        expect(
            screen.getByRole('heading', { name: 'first 공고' }),
        ).toBeVisible();
    });

    it.each<Notice['guideState']>([
        'REVIEWING',
        'CHANGE_REVIEW',
        'UNSUPPORTED',
    ])(
        '준비 안내가 %s이면 남아 있는 사유를 공개하지 않는다',
        async (guideState) => {
            vi.mocked(api.notice).mockResolvedValue({
                ...notice(),
                guideState,
            });
            mount();
            await screen.findByRole('heading', { name: 'first 공고' });
            expect(screen.queryByRole('dialog')).toBeNull();
            expect(
                screen.queryByText(notice().reviewIssues![0].detail),
            ).toBeNull();
        },
    );

    it('사유가 없는 정상 제공 공고에는 팝업을 만들지 않는다', async () => {
        vi.mocked(api.notice).mockResolvedValue({
            ...notice(),
            reviewIssues: [],
        });
        mount();
        await screen.findByRole('heading', { name: 'first 공고' });
        expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    });

    it('공고를 불러오는 동안 표시하지 않고 준비된 뒤 한 번 연다', async () => {
        let resolve!: (value: Notice) => void;
        vi.mocked(api.notice).mockReturnValue(
            new Promise((done) => {
                resolve = done;
            }),
        );
        mount();
        expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
        await act(async () => resolve(notice()));
        expect(await openedDialog()).toBeVisible();
    });

    it('관심 지역 설정이 먼저 끝나기를 기다린다', async () => {
        const session = {
            ...vi.mocked(useSession).getMockImplementation()!(),
            user: {
                id: 'user',
                name: '회원',
                email: '',
                role: 'USER' as const,
                regionPromptPending: true,
            },
        };
        vi.mocked(useSession).mockReturnValue(session);
        const view = mount();
        await screen.findByRole('heading', { name: 'first 공고' });
        expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
        vi.mocked(useSession).mockReturnValue({
            ...session,
            user: { ...session.user, regionPromptPending: false },
        });
        view.rerenderSession();
        expect(await openedDialog()).toBeVisible();
    });

    it('먼저 열린 팝업이 닫힌 뒤 표시하고 Escape 취소로 닫혀도 다시 열리지 않는다', async () => {
        const other = document.createElement('dialog');
        other.setAttribute('aria-label', '기존 안내');
        document.body.append(other);
        other.showModal();
        try {
            const { client } = mount();
            await screen.findByRole('heading', { name: 'first 공고' });
            expect(screen.queryByRole('dialog', { name: title })).toBeNull();
            act(() => other.close());
            const dialog = await openedDialog();
            fireEvent(dialog, new Event('cancel', { cancelable: true }));
            expect(screen.queryByRole('dialog', { name: title })).toBeNull();
            await act(async () => {
                await client.invalidateQueries({
                    queryKey: ['notice', 'first'],
                });
            });
            expect(screen.queryByRole('dialog', { name: title })).toBeNull();
            expect(document.documentElement.style.overflow).toBe('');
        } finally {
            other.remove();
        }
    });

    it('팝업이 떠 있는 동안 배경 스크롤만 막고 화면을 벗어나면 기존 잠금 상태를 복원한다', async () => {
        document.documentElement.style.overflow = 'auto';
        const { unmount } = mount();
        const dialog = await openedDialog();
        const backgroundWheel = new WheelEvent('wheel', {
            bubbles: true,
            cancelable: true,
        });
        document
            .querySelector('[data-notice-detail-scroll]')!
            .dispatchEvent(backgroundWheel);
        expect(backgroundWheel.defaultPrevented).toBe(true);
        const dialogWheel = new WheelEvent('wheel', {
            bubbles: true,
            cancelable: true,
        });
        dialog.querySelector('strong')!.dispatchEvent(dialogWheel);
        expect(dialogWheel.defaultPrevented).toBe(false);
        unmount();
        await waitFor(() =>
            expect(document.documentElement.style.overflow).toBe('auto'),
        );
        document.documentElement.style.removeProperty('overflow');
    });
});
