import { afterEach, expect, it, vi } from 'vitest';
import { call, clearToken, setToken } from './transport';

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}
const changed = { code: 'SESSION_CHANGED' };
const csrf = () => Response.json({ token: 'csrf' });
const unauthorized = () => new Response(null, { status: 401 });

afterEach(() => {
    clearToken();
    vi.unstubAllGlobals();
});

it.each(['B', 'logout', 'A again'])(
    'does not replay an old write after switching to %s',
    async (next) => {
        const response = deferred<Response>();
        const sent = deferred<void>();
        const fetch = vi.fn(async (path: string) => {
            if (path.endsWith('/csrf')) return csrf();
            sent.resolve();
            return response.promise;
        });
        vi.stubGlobal('fetch', fetch);
        setToken('A');
        const request = call('/member/profile', 'PUT', { name: 'A name' });
        const rejected = expect(request).rejects.toMatchObject(changed);
        await sent.promise;
        clearToken();
        if (next === 'B') setToken('B');
        if (next === 'A again') {
            setToken('B');
            clearToken();
            setToken('A');
        }
        response.resolve(unauthorized());
        await rejected;
        expect(fetch.mock.calls.map(([path]) => path)).toEqual([
            '/api/v1/auth/csrf',
            '/api/v1/member/profile',
        ]);
    },
);

it('does not send a write whose CSRF request finishes after logout', async () => {
    const response = deferred<Response>();
    const fetch = vi.fn(() => response.promise);
    vi.stubGlobal('fetch', fetch);
    setToken('A');
    const rejected = expect(
        call('/member/regions', 'PUT', { regions: ['서울'] }),
    ).rejects.toMatchObject(changed);
    clearToken();
    response.resolve(csrf());
    await rejected;
    expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([200, 401])(
    'ignores an old refresh response (%s) without overwriting or expiring B',
    async (status) => {
        const response = deferred<Response>();
        const started = deferred<void>();
        const expired = vi.fn();
        window.addEventListener('jibro.session-expired', expired);
        const fetch = vi.fn(async (path: string, options: RequestInit) => {
            if (path.endsWith('/csrf')) return csrf();
            if (path.endsWith('/refresh')) {
                started.resolve();
                return response.promise;
            }
            return (options.headers as Record<string, string>).Authorization ===
                'Bearer A'
                ? unauthorized()
                : Response.json({ id: 'B' });
        });
        vi.stubGlobal('fetch', fetch);
        try {
            setToken('A');
            const rejected = expect(call('/users/me')).rejects.toMatchObject(
                changed,
            );
            await started.promise;
            clearToken();
            setToken('B');
            response.resolve(
                status === 200
                    ? Response.json({ accessToken: 'A refreshed' })
                    : unauthorized(),
            );
            await rejected;
            expect(await call('/users/me')).toEqual({ id: 'B' });
            expect(fetch.mock.calls.at(-1)?.[1].headers).toMatchObject({
                Authorization: 'Bearer B',
            });
            expect(expired).not.toHaveBeenCalled();
        } finally {
            window.removeEventListener('jibro.session-expired', expired);
        }
    },
);

it('an old refresh cleanup does not release the new session single-flight refresh', async () => {
    const old = deferred<Response>();
    const current = deferred<Response>();
    const oldStarted = deferred<void>();
    const currentStarted = deferred<void>();
    const thirdSent = deferred<void>();
    let refreshCount = 0;
    const fetch = vi.fn(async (path: string, options: RequestInit) => {
        if (path.endsWith('/csrf')) return csrf();
        if (path.endsWith('/refresh')) {
            refreshCount++;
            if (refreshCount === 1) {
                oldStarted.resolve();
                return old.promise;
            }
            currentStarted.resolve();
            return current.promise;
        }
        if (path.endsWith('/third')) thirdSent.resolve();
        return (options.headers as Record<string, string>).Authorization ===
            'Bearer B refreshed'
            ? Response.json({ ok: true })
            : unauthorized();
    });
    vi.stubGlobal('fetch', fetch);
    setToken('A');
    const rejected = expect(call('/first')).rejects.toMatchObject(changed);
    await oldStarted.promise;
    clearToken();
    setToken('B');
    const second = call('/second');
    await currentStarted.promise;
    old.resolve(Response.json({ accessToken: 'A refreshed' }));
    await rejected;
    const third = call('/third');
    await thirdSent.promise;
    current.resolve(Response.json({ accessToken: 'B refreshed' }));
    expect(await second).toEqual({ ok: true });
    expect(await third).toEqual({ ok: true });
    expect(refreshCount).toBe(2);
});

it('shares one refresh between concurrent requests in the same session', async () => {
    const fetch = vi.fn(async (path: string, options: RequestInit) => {
        if (path.endsWith('/csrf')) return csrf();
        if (path.endsWith('/refresh'))
            return Response.json({ accessToken: 'renewed' });
        return (options.headers as Record<string, string>).Authorization ===
            'Bearer renewed'
            ? Response.json({ ok: true })
            : unauthorized();
    });
    vi.stubGlobal('fetch', fetch);
    setToken('A');
    expect(await Promise.all([call('/first'), call('/second')])).toEqual([
        { ok: true },
        { ok: true },
    ]);
    expect(
        fetch.mock.calls.filter(([path]) => path.endsWith('/refresh')),
    ).toHaveLength(1);
});

it('reuses a completed same-session refresh for a delayed 401', async () => {
    const delayed = deferred<Response>();
    const sent = deferred<void>();
    let count = 0;
    const fetch = vi.fn(async (path: string, options: RequestInit) => {
        if (path.endsWith('/csrf')) return csrf();
        if (path.endsWith('/refresh')) {
            count++;
            return Response.json({ accessToken: 'renewed' });
        }
        if (
            (options.headers as Record<string, string>).Authorization ===
            'Bearer renewed'
        )
            return Response.json({ ok: true });
        if (path.endsWith('/slow')) {
            sent.resolve();
            return delayed.promise;
        }
        return unauthorized();
    });
    vi.stubGlobal('fetch', fetch);
    setToken('A');
    const slow = call('/slow');
    await sent.promise;
    expect(await call('/fast')).toEqual({ ok: true });
    delayed.resolve(unauthorized());
    expect(await slow).toEqual({ ok: true });
    expect(count).toBe(1);
});

it('rejects a successful old response body that completes after a session change', async () => {
    const body = deferred<string>();
    const reading = deferred<void>();
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({
            ok: true,
            status: 200,
            text: () => {
                reading.resolve();
                return body.promise;
            },
        })),
    );
    setToken('A');
    const rejected = expect(call('/users/me')).rejects.toMatchObject(changed);
    await reading.promise;
    setToken('B');
    body.resolve('{"id":"A"}');
    await rejected;
});
