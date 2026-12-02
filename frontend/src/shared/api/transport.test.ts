import { afterEach, describe, expect, it, vi } from 'vitest';
import { call, clearToken, setToken } from './transport';
import { safeReturn } from './returnPath';
afterEach(() => {
    clearToken();
    vi.unstubAllGlobals();
});
describe('실제 서버 API 전송', () => {
    it('사람 확인 만료는 재로그인·자동 저장 재전송 없이 별도 신호를 보낸다', async () => {
        const required = vi.fn();
        const expired = vi.fn();
        window.addEventListener(
            'jibro.visitor-verification-required',
            required,
        );
        window.addEventListener('jibro.session-expired', expired);
        try {
            const fetch = vi
                .fn()
                .mockResolvedValue(
                    Response.json(
                        { code: 'HUMAN_VERIFICATION_REQUIRED' },
                        { status: 403 },
                    ),
                );
            vi.stubGlobal('fetch', fetch);
            await expect(call('/notices')).rejects.toMatchObject({
                status: 403,
                code: 'HUMAN_VERIFICATION_REQUIRED',
            });
            expect(required).toHaveBeenCalledTimes(1);
            expect(expired).not.toHaveBeenCalled();
            expect(fetch).toHaveBeenCalledTimes(1);
        } finally {
            window.removeEventListener(
                'jibro.visitor-verification-required',
                required,
            );
            window.removeEventListener('jibro.session-expired', expired);
        }
    });
    it('401 이후 한 번 재발급하고 같은 요청을 새 토큰으로 재시도', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(new Response('{}', { status: 401 }))
            .mockResolvedValueOnce(Response.json({ token: 'csrf' }))
            .mockResolvedValueOnce(Response.json({ accessToken: 'new-token' }))
            .mockResolvedValueOnce(Response.json({ id: '1' }));
        vi.stubGlobal('fetch', fetch);
        setToken('old-token');
        expect(await call('/users/me')).toEqual({ id: '1' });
        expect(fetch.mock.calls[2][1].headers['X-CSRF-TOKEN']).toBe('csrf');
        expect(fetch.mock.calls[2][1].headers.Authorization).toBeUndefined();
        expect(fetch.mock.calls[2][1].signal).toBeUndefined();
        expect(fetch.mock.calls[3][1].headers.Authorization).toBe(
            'Bearer new-token',
        );
    });
    it('갱신 토큰까지 만료되면 개인 화면에 재로그인 신호를 한 번 보낸다', async () => {
        const expired = vi.fn();
        window.addEventListener('jibro.session-expired', expired);
        try {
            setToken('expired');
            vi.stubGlobal(
                'fetch',
                vi
                    .fn()
                    .mockResolvedValueOnce(new Response(null, { status: 401 }))
                    .mockResolvedValueOnce(Response.json({ token: 'csrf' }))
                    .mockResolvedValueOnce(new Response(null, { status: 401 })),
            );
            await expect(call('/preparations')).rejects.toMatchObject({
                status: 401,
            });
            expect(expired).toHaveBeenCalledTimes(1);
        } finally {
            window.removeEventListener('jibro.session-expired', expired);
        }
    });
    it('빈 201 회원가입 응답을 정상 처리한다', async () => {
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValueOnce(Response.json({ token: 'csrf' }))
                .mockResolvedValueOnce(new Response(null, { status: 201 })),
        );
        await expect(call('/auth/signup', 'POST', {})).resolves.toBeUndefined();
    });
    it('토큰 재발급 이후 업무 충돌을 인증 오류로 바꾸지 않는다', async () => {
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValueOnce(new Response('{}', { status: 401 }))
                .mockResolvedValueOnce(Response.json({ token: 'csrf' }))
                .mockResolvedValueOnce(
                    Response.json({ accessToken: 'new-token' }),
                )
                .mockResolvedValueOnce(
                    Response.json(
                        { code: 'VERSION_CONFLICT', message: '다시 확인' },
                        { status: 409 },
                    ),
                ),
        );
        await expect(call('/preparations/1')).rejects.toMatchObject({
            status: 409,
            code: 'VERSION_CONFLICT',
        });
    });
    it('409의 업무 오류 코드를 보존한다', async () => {
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValue(
                    Response.json(
                        { message: '변경 확인 필요', code: 'STALE_VERSION' },
                        { status: 409 },
                    ),
                ),
        );
        await expect(call('/preparations/1')).rejects.toMatchObject({
            status: 409,
            code: 'STALE_VERSION',
        });
    });
    it('서버 조회가 지연되면 계속 로딩하지 않고 오류를 보여준다', async () => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        const fetch = vi
            .fn()
            .mockRejectedValue(new DOMException('timeout', 'TimeoutError'));
        vi.stubGlobal('fetch', fetch);
        try {
            await expect(call('/notices')).rejects.toThrow('서버 응답이 지연');
            expect(timeout).toHaveBeenCalledWith(8000);
            expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
        } finally {
            timeout.mockRestore();
        }
    });
    it('저장 요청은 응답 시간만으로 중단하지 않는다', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(Response.json({ token: 'csrf' }))
            .mockResolvedValueOnce(Response.json({ ok: true }));
        vi.stubGlobal('fetch', fetch);
        await call('/preparations/1', 'POST', { state: 'READY' });
        expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
        expect(fetch.mock.calls[1][1].signal).toBeUndefined();
    });

    it('사람 확인 요청만 제한 시간 뒤 재시도 가능하게 하고 토큰을 자동 재전송하지 않는다', async () => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(Response.json({ token: 'csrf' }))
            .mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'));
        vi.stubGlobal('fetch', fetch);
        try {
            await expect(
                call('/security/visitor', 'POST', { token: 'single-use' }),
            ).rejects.toThrow('서버 응답이 지연');
            expect(timeout).toHaveBeenLastCalledWith(15000);
            expect(fetch.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal);
            expect(fetch).toHaveBeenCalledTimes(2);
        } finally {
            timeout.mockRestore();
        }
    });
    it('로그인 복귀 경로가 외부 사이트를 가리키지 않는다', () => {
        expect(safeReturn('https://example.com')).toBe('/preparations');
        expect(safeReturn('//example.com')).toBe('/preparations');
        expect(safeReturn('/\\example.com')).toBe('/preparations');
        expect(safeReturn('/notices/1')).toBe('/notices/1');
    });
});
