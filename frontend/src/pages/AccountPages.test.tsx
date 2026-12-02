import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Session } from '../features/auth/useSession';
import { socialLogin } from '../features/auth/socialLogin';
import { api } from '../features/housing/api';
import { CallbackPage, LoginPage } from './AccountPages';

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.spyOn(api, 'providers').mockResolvedValue(['google', 'kakao']);
    vi.spyOn(api, 'meta').mockResolvedValue({ sampleData: false });
    vi.spyOn(socialLogin, 'start').mockImplementation(() => {});
});
afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
});

function Destination() {
    const location = useLocation();
    return <p>{location.pathname + location.search + location.hash}</p>;
}

function setup({ route = '/login', signedIn = false, loading = false } = {}) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <StrictMode>
            <QueryClientProvider client={client}>
                <MemoryRouter initialEntries={[route]}>
                    <Session.Provider
                        value={{
                            user: signedIn
                                ? {
                                      id: 'member',
                                      name: '회원',
                                      email: 'member@example.invalid',
                                      role: 'USER',
                                  }
                                : null,
                            loading,
                            error: null,
                            refresh: async () => {},
                        }}
                    >
                        <Routes>
                            <Route path="/login" element={<LoginPage />} />
                            <Route
                                path="/auth/callback"
                                element={<CallbackPage />}
                            />
                            <Route path="*" element={<Destination />} />
                        </Routes>
                    </Session.Provider>
                </MemoryRouter>
            </QueryClientProvider>
            ,
        </StrictMode>,
    );
    return userEvent.setup();
}

it('shows the remaining wait returned by login without clearing the entered identifier', async () => {
    vi.spyOn(api, 'login').mockRejectedValue(
        new Error('로그인 시도가 많습니다. 3분 후에 다시 시도해 주세요.'),
    );
    const user = setup();
    await user.type(screen.getByLabelText('이메일'), 'member@example.invalid');
    await user.type(
        screen.getByLabelText('비밀번호', { exact: true }),
        'wrong-password',
    );
    await user.click(screen.getByRole('button', { name: '로그인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
        '로그인 시도가 많습니다. 3분 후에 다시 시도해 주세요.',
    );
    expect(screen.getByLabelText('이메일')).toHaveValue(
        'member@example.invalid',
    );
});

it('keeps unconfigured providers disabled', async () => {
    vi.mocked(api.providers).mockResolvedValue([]);
    const user = setup();
    await waitFor(() => expect(api.providers).toHaveBeenCalled());
    const google = screen.getByRole('button', { name: 'Google로 계속하기' });
    const kakao = screen.getByRole('button', { name: '카카오로 계속하기' });
    expect(google).toBeDisabled();
    expect(kakao).toBeDisabled();
    await user.click(google);
    await user.click(kakao);
    expect(socialLogin.start).not.toHaveBeenCalled();
});

it.each([
    ['google', 'Google로 계속하기'],
    ['kakao', '카카오로 계속하기'],
] as const)(
    'starts the configured %s provider with the original destination',
    async (provider, label) => {
        vi.mocked(api.providers).mockResolvedValue([provider]);
        const user = setup({
            route: '/login?returnTo=%2Fnotices%2F17%3Fview%3Dconditions%23questions',
        });
        const button = screen.getByRole('button', { name: label });
        await waitFor(() => expect(button).toBeEnabled());
        await user.click(button);
        expect(socialLogin.start).toHaveBeenCalledWith(
            provider,
            '/notices/17?view=conditions#questions',
            false,
        );
        expect(
            screen.getByRole('button', {
                name:
                    provider === 'google'
                        ? '카카오로 계속하기'
                        : 'Google로 계속하기',
            }),
        ).toBeDisabled();
    },
);

it.each(['provider', 'account'])(
    'preserves the saved destination after an OAuth %s failure',
    async (error) => {
        sessionStorage.setItem('jibro.returnTo', '/notices/17?view=conditions');
        const user = setup({ route: '/login?oauthError=' + error });
        const button = screen.getByRole('button', {
            name: 'Google로 계속하기',
        });
        await waitFor(() => expect(button).toBeEnabled());
        await user.click(button);
        expect(socialLogin.start).toHaveBeenCalledWith(
            'google',
            '/notices/17?view=conditions',
            false,
        );
        expect(
            screen.getByRole('link', { name: '이메일로 회원가입' }),
        ).toHaveAttribute(
            'href',
            '/signup?returnTo=%2Fnotices%2F17%3Fview%3Dconditions',
        );
    },
);

it('returns to the saved path and clears it after callback session restoration', async () => {
    sessionStorage.setItem(
        'jibro.returnTo',
        '/notices/17?view=conditions#questions',
    );
    setup({ route: '/auth/callback', signedIn: true });
    expect(
        await screen.findByText('/notices/17?view=conditions#questions'),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem('jibro.returnTo')).toBeNull();
});

it('retains the original path when retrying a callback without a restored session', async () => {
    sessionStorage.setItem('jibro.returnTo', '/notices/17?view=conditions');
    const user = setup({ route: '/auth/callback' });
    const retry = screen.getByRole('link', { name: '로그인으로 돌아가기' });
    expect(retry).toHaveAttribute(
        'href',
        '/login?returnTo=%2Fnotices%2F17%3Fview%3Dconditions',
    );
    await user.click(retry);
    const button = screen.getByRole('button', { name: '카카오로 계속하기' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(socialLogin.start).toHaveBeenCalledWith(
        'kakao',
        '/notices/17?view=conditions',
        false,
    );
});

it('waits for callback session restoration before offering a retry', () => {
    sessionStorage.setItem('jibro.returnTo', '/notices/17');
    setup({ route: '/auth/callback', loading: true });
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(
        screen.queryByRole('link', { name: '로그인으로 돌아가기' }),
    ).not.toBeInTheDocument();
    expect(sessionStorage.getItem('jibro.returnTo')).toBe('/notices/17');
});

it('toggles password visibility without losing the entered password', async () => {
    const user = setup();
    const password = screen.getByLabelText('비밀번호', { exact: true });
    await user.type(password, 'test-password-123');
    await user.click(screen.getByRole('button', { name: '비밀번호 보기' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('test-password-123');
    await user.click(screen.getByRole('button', { name: '비밀번호 숨기기' }));
    expect(password).toHaveAttribute('type', 'password');
});

it('remembers only the email after successful login and sends the persistence choice', async () => {
    vi.spyOn(api, 'login').mockResolvedValue({
        id: 'member',
        name: '회원',
        email: 'test@example.invalid',
        role: 'USER',
    });
    const user = setup();
    await user.type(screen.getByLabelText('이메일'), 'test@example.invalid');
    await user.type(
        screen.getByLabelText('비밀번호', { exact: true }),
        'test-password-123',
    );
    await user.click(screen.getByRole('checkbox', { name: '아이디 저장' }));
    await user.click(screen.getByRole('checkbox', { name: '로그인 유지' }));
    await user.click(screen.getByRole('button', { name: '로그인' }));
    await waitFor(() =>
        expect(localStorage.getItem('jibro.remembered-email')).toBe(
            'test@example.invalid',
        ),
    );
    expect(api.login).toHaveBeenCalledWith(
        'test@example.invalid',
        'test-password-123',
        true,
    );
    expect(JSON.stringify(localStorage)).not.toContain('test-password-123');
});

it('restores a saved email and deletes it immediately when unchecked', async () => {
    localStorage.setItem('jibro.remembered-email', 'saved@example.invalid');
    const user = setup();
    expect(screen.getByLabelText('이메일')).toHaveValue(
        'saved@example.invalid',
    );
    expect(
        screen.getByRole('checkbox', { name: '로그인 유지' }),
    ).not.toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: '아이디 저장' }));
    expect(localStorage.getItem('jibro.remembered-email')).toBeNull();
});

it('passes the same keep-signed-in choice to social login', async () => {
    const user = setup();
    await user.click(screen.getByRole('checkbox', { name: '로그인 유지' }));
    await user.click(
        await screen.findByRole('button', { name: 'Google로 계속하기' }),
    );
    expect(socialLogin.start).toHaveBeenCalledWith('google', '/my', true);
});
