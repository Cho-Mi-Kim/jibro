import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../features/auth/useSession';
import { api } from '../features/housing/api';
import { notices } from '../features/housing/demo';
import type { Preparation, Question, User } from '../features/housing/types';
import { OneTimeCheckSession } from '../features/preparation/OneTimeCheckSession';
import { oneTimeCheckApi } from '../features/preparation/oneTimeCheckApi';
import { ConditionsPage } from './ConditionsPage';

const user: User = {
    id: 'memory-owner',
    name: '사용자',
    email: 'test@example.invalid',
    role: 'USER',
};
const question: Question = {
    id: 'family',
    title: '함께 확인할 가족 상황이 있나요?',
    reason: '내 상황을 선택해요.',
    evidence: { label: '테스트', url: null, checkedAt: '2026-12-04' },
    inputKind: 'MULTIPLE',
    options: [
        { value: 'SAME', label: '배우자와 같은 등본이에요' },
        { value: 'SEPARATE', label: '배우자와 등본이 달라요' },
        { value: 'UNKNOWN', label: '잘 모르겠어요' },
    ],
};
const notice = {
    ...notices[0],
    questions: [question],
    documentTemplates: [],
    schedules: [],
};
const previous = [
    {
        preparationId: 'old',
        noticeId: 'old-notice',
        questions: [question],
        answers: { family: ['SEPARATE'] },
    },
];
const preparation: Preparation = {
    id: 'new',
    noticeId: notice.id,
    title: notice.title,
    version: 1,
    revision: 1,
    guideState: 'AVAILABLE',
    questions: [question],
    answers: {},
    documents: [],
    schedules: [],
    progress: 0,
    houseStage: 0,
    warnings: [],
    nextAction: { label: '', reason: '', path: '' },
};
function session(current: User | null) {
    return {
        user: current,
        loading: false,
        error: null,
        refresh: async () => {},
    };
}
function singleUse(current: User | null = user) {
    return (
        <MemoryRouter>
            <Session.Provider value={session(current)}>
                <OneTimeCheckSession notice={notice} />
            </Session.Provider>
        </MemoryRouter>
    );
}

type Boundary = '계정 A→B' | '계정 A→B→A' | '이탈 후 재진입' | '페이지 복원';

function crossBoundary(view: ReturnType<typeof render>, boundary: Boundary) {
    if (boundary === '페이지 복원') {
        act(() => {
            window.dispatchEvent(new Event('pagehide'));
            window.dispatchEvent(
                new PageTransitionEvent('pageshow', { persisted: true }),
            );
        });
    } else if (boundary === '이탈 후 재진입') {
        view.rerender(<></>);
        view.rerender(singleUse());
    } else {
        view.rerender(singleUse({ ...user, id: 'account-b' }));
        if (boundary === '계정 A→B→A') view.rerender(singleUse());
    }
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<T>((ok, fail) => {
        resolve = ok;
        reject = fail;
    });
    return { promise, resolve, reject };
}

function responseOrders(boundaries: Boundary[]) {
    return boundaries.flatMap((boundary) =>
        (['이전 먼저', '현재 먼저'] as const).flatMap((order) =>
            (['성공', '실패'] as const).map((outcome) => ({
                boundary,
                order,
                outcome,
                replies:
                    order === '이전 먼저'
                        ? ['old', 'current']
                        : ['current', 'old'],
            })),
        ),
    );
}

beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.spyOn(api, 'answerMemory').mockResolvedValue(structuredClone(previous));
    vi.spyOn(api, 'answers').mockResolvedValue({
        ...preparation,
        revision: 2,
        answers: { family: ['SEPARATE'] },
    });
    vi.spyOn(oneTimeCheckApi, 'evaluate').mockResolvedValue({
        noticeId: notice.id,
        version: 1,
        title: notice.title,
        questions: [question],
        answers: { family: ['SEPARATE'] },
        documents: [],
        warnings: [],
    });
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('세션 경계와 응답 도착 순서', () => {
    const boundaries: Boundary[] = ['계정 A→B', '계정 A→B→A', '이탈 후 재진입'];

    it.each(responseOrders(boundaries))(
        '이전 답변 조회 / $boundary / $order / 이전 응답 $outcome',
        async ({ boundary, order, outcome, replies }) => {
            const old = deferred<typeof previous>();
            const current = deferred<typeof previous>();
            const read = vi
                .mocked(api.answerMemory)
                .mockReturnValueOnce(old.promise);
            if (boundary === '계정 A→B→A') read.mockResolvedValueOnce([]);
            read.mockReturnValueOnce(current.promise);
            const view = render(singleUse());
            crossBoundary(view, boundary);
            expect(read).toHaveBeenCalledTimes(
                boundary === '계정 A→B→A' ? 3 : 2,
            );
            const other = () =>
                screen.getByRole('checkbox', {
                    name: '배우자와 등본이 달라요',
                });
            const mine = () =>
                screen.getByRole('checkbox', {
                    name: '배우자와 같은 등본이에요',
                });
            for (const reply of replies) {
                await act(async () => {
                    if (reply === 'current')
                        current.resolve([
                            { ...previous[0], answers: { family: ['SAME'] } },
                        ]);
                    else if (outcome === '성공') old.resolve(previous);
                    else old.reject(new Error('지난 조회 오류'));
                });
                expect(other()).not.toBeChecked();
                if (reply === 'current' || order === '현재 먼저')
                    expect(mine()).toBeChecked();
                else expect(mine()).not.toBeChecked();
                expect(
                    screen.queryByText(/이전 답변을 불러오지 못했어요/),
                ).toBeNull();
            }
            expect(api.answers).not.toHaveBeenCalled();
        },
    );

    it.each(responseOrders([...boundaries, '페이지 복원']))(
        '일회성 평가 / $boundary / $order / 이전 응답 $outcome',
        async ({ boundary, order, outcome, replies }) => {
            type Evaluation = Awaited<
                ReturnType<typeof oneTimeCheckApi.evaluate>
            >;
            const old = deferred<Evaluation>();
            const current = deferred<Evaluation>();
            vi.mocked(api.answerMemory).mockResolvedValue([]);
            const evaluate = vi
                .mocked(oneTimeCheckApi.evaluate)
                .mockReturnValueOnce(old.promise)
                .mockReturnValueOnce(current.promise);
            const view = render(singleUse());
            const input = userEvent.setup();
            const submit = () =>
                input.click(screen.getByRole('button', { name: '결과 확인' }));
            await input.click(
                screen.getByRole('checkbox', {
                    name: '배우자와 등본이 달라요',
                }),
            );
            await submit();
            crossBoundary(view, boundary);
            expect(
                screen.getByRole('button', { name: '결과 확인' }),
            ).toBeDisabled();
            await input.click(
                screen.getByRole('checkbox', {
                    name: '배우자와 같은 등본이에요',
                }),
            );
            await submit();
            expect(evaluate.mock.calls.map((call) => call[2])).toEqual([
                { family: ['SEPARATE'] },
                { family: ['SAME'] },
            ]);
            const payload = (value: string): Evaluation => ({
                noticeId: notice.id,
                version: notice.version,
                title: notice.title,
                questions: [question],
                answers: { family: [value] },
                documents: [],
                warnings: [],
            });
            for (const reply of replies) {
                await act(async () => {
                    if (reply === 'current') current.resolve(payload('SAME'));
                    else if (outcome === '성공')
                        old.resolve(payload('SEPARATE'));
                    else old.reject(new Error('지난 평가 오류'));
                });
                expect(screen.queryByRole('alert')).toBeNull();
                expect(
                    screen.queryByText('내 답변: 배우자와 등본이 달라요'),
                ).toBeNull();
                if (reply === 'old' && order === '이전 먼저') {
                    expect(
                        screen.getByRole('button', { name: '확인 중…' }),
                    ).toBeDisabled();
                } else {
                    expect(
                        screen.getByText('내 답변: 배우자와 같은 등본이에요'),
                    ).toBeVisible();
                }
            }
            expect(api.answers).not.toHaveBeenCalled();
        },
    );
});

describe('실제 질문 화면의 이전 답변 자동 입력', () => {
    it('일회성은 자동 선택을 보여주고 명시적 결과 확인 후에도 계정에 저장하지 않는다', async () => {
        render(singleUse());
        await screen.findByText('이전 답변을 불러왔어요');
        expect(
            screen.getByRole('checkbox', { name: '배우자와 등본이 달라요' }),
        ).toBeChecked();
        expect(oneTimeCheckApi.evaluate).not.toHaveBeenCalled();
        expect(api.answers).not.toHaveBeenCalled();
        await userEvent.click(
            screen.getByRole('button', { name: '결과 확인' }),
        );
        await screen.findByText('이번 조건 확인 결과');
        expect(oneTimeCheckApi.evaluate).toHaveBeenCalledWith(
            notice.id,
            notice.version,
            { family: ['SEPARATE'] },
        );
        expect(api.answers).not.toHaveBeenCalled();
    });
    it('직접 입력을 누르면 자동 선택이 지워지고 이후 새로 불러오지 않는다', async () => {
        render(singleUse());
        await screen.findByText('이전 답변을 불러왔어요');
        await userEvent.click(
            screen.getByRole('button', { name: '직접 입력' }),
        );
        expect(
            screen.getByRole('checkbox', { name: '배우자와 등본이 달라요' }),
        ).not.toBeChecked();
        expect(
            screen.getByRole('button', { name: '결과 확인' }),
        ).toBeDisabled();
    });
    it('늦게 조회된 기억이 사용자가 방금 선택한 답변을 덮어쓰지 않는다', async () => {
        let resolve!: (records: typeof previous) => void;
        vi.mocked(api.answerMemory).mockImplementation(
            () =>
                new Promise((done) => {
                    resolve = done;
                }),
        );
        render(singleUse());
        await userEvent.click(
            screen.getByRole('checkbox', { name: '배우자와 같은 등본이에요' }),
        );
        await act(async () => {
            resolve(previous);
        });
        expect(screen.queryByText('이전 답변을 불러왔어요')).toBeNull();
        expect(
            screen.getByRole('checkbox', { name: '배우자와 같은 등본이에요' }),
        ).toBeChecked();
        expect(
            screen.getByRole('checkbox', { name: '배우자와 등본이 달라요' }),
        ).not.toBeChecked();
    });
    it('로그아웃하거나 계정이 바뀌면 기존 기억과 답변이 남지 않고 늦은 응답도 버린다', async () => {
        const view = render(singleUse());
        await screen.findByText('이전 답변을 불러왔어요');
        await userEvent.click(
            screen.getByRole('checkbox', { name: '배우자와 등본이 달라요' }),
        );
        view.rerender(singleUse(null));
        expect(screen.queryByText('이전 답변을 불러왔어요')).toBeNull();
        expect(
            screen.getByRole('checkbox', { name: '배우자와 등본이 달라요' }),
        ).not.toBeChecked();
        vi.mocked(api.answerMemory).mockResolvedValue([]);
        view.rerender(singleUse({ ...user, id: 'other' }));
        await waitFor(() => expect(api.answerMemory).toHaveBeenCalledTimes(2));
        expect(
            screen.getByRole('checkbox', { name: '배우자와 등본이 달라요' }),
        ).not.toBeChecked();
    });
    it('비로그인은 기억을 조회하지 않고, 조회 실패도 수동 질문 진행을 막지 않는다', async () => {
        const view = render(singleUse(null));
        expect(api.answerMemory).not.toHaveBeenCalled();
        vi.mocked(api.answerMemory).mockRejectedValue(new Error('offline'));
        view.rerender(singleUse());
        await screen.findByText(
            '이전 답변을 불러오지 못했어요. 직접 입력하면 계속할 수 있어요.',
        );
        await userEvent.click(
            screen.getByRole('checkbox', { name: '배우자와 같은 등본이에요' }),
        );
        expect(screen.getByRole('button', { name: '결과 확인' })).toBeEnabled();
    });
    it.each(['다음', '화면 이탈'])(
        '내 준비에서 이전 답변을 불러온 뒤 %s',
        async (action) => {
            vi.spyOn(api, 'preparation').mockResolvedValue(preparation);
            const client = new QueryClient({
                defaultOptions: { queries: { retry: false } },
            });
            const view = render(
                <QueryClientProvider client={client}>
                    <Session.Provider value={session(user)}>
                        <MemoryRouter
                            initialEntries={[
                                '/preparations/new/conditions/edit',
                            ]}
                        >
                            <Routes>
                                <Route
                                    path="/preparations/:preparationId/conditions/edit"
                                    element={
                                        <ConditionsPage mode="questions" />
                                    }
                                />
                                <Route
                                    path="/preparations/:preparationId/conditions/result"
                                    element={<p>저장 결과</p>}
                                />
                            </Routes>
                        </MemoryRouter>
                    </Session.Provider>
                </QueryClientProvider>,
            );
            await screen.findByText('이전 답변을 불러왔어요');
            expect(api.answers).not.toHaveBeenCalled();
            if (action === '화면 이탈') {
                await userEvent.click(
                    screen.getByRole('button', { name: '직접 입력' }),
                );
                const choice = screen.getByRole('checkbox', {
                    name: '배우자와 같은 등본이에요',
                });
                await userEvent.click(choice);
                expect(choice).toBeChecked();
                view.unmount();
                expect(api.answers).not.toHaveBeenCalled();
                expect(
                    client.getQueryData(['preparation', user.id, 'new']),
                ).toMatchObject({ answers: {} });
                return;
            }
            await userEvent.click(screen.getByRole('button', { name: '다음' }));
            await screen.findByText('저장 결과');
            expect(api.answers).toHaveBeenCalledWith(
                'new',
                1,
                { family: ['SEPARATE'] },
                'family',
            );
            expect(
                client.getQueryData(['preparation', user.id, 'new']),
            ).toMatchObject({ answers: { family: ['SEPARATE'] } });
        },
    );
});
