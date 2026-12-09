import {
    ApiError,
    sessionExpiredEvent,
    visitorVerificationRequiredEvent,
} from './client';
import { pagesDemo } from './environment';
const READ_TIMEOUT_MS = 8000;
const VERIFICATION_TIMEOUT_MS = 15000;
let accessToken: string | null = null;
let sessionGeneration = 0;
let refreshing: Promise<void> | null = null;
type RequestAdapter = <T>(
    path: string,
    method: string,
    body?: unknown,
) => Promise<T>;
let requestAdapter: RequestAdapter | null = null;

export function configureRequestAdapter(adapter: RequestAdapter) {
    requestAdapter = adapter;
}
export const demoMode =
    pagesDemo || (import.meta.env.DEV && import.meta.env.MODE === 'demo');
export function clearToken() {
    sessionGeneration++;
    refreshing = null;
    accessToken = null;
}
export function setToken(token: string) {
    sessionGeneration++;
    refreshing = null;
    accessToken = token;
}
function requireSession(generation: number) {
    if (generation !== sessionGeneration)
        throw new ApiError(
            409,
            '로그인 상태가 변경되어 이전 요청을 중단했습니다. 현재 계정에서 다시 확인해 주세요.',
            'SESSION_CHANGED',
        );
}
function expire(token: string | null) {
    if (accessToken !== token || token === null) return;
    clearToken();
    window.dispatchEvent(new Event(sessionExpiredEvent));
}
async function fetchSafely(
    path: string,
    options: RequestInit,
    timeoutMs?: number,
) {
    try {
        return await fetch(path, {
            ...options,
            ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
        });
    } catch (error) {
        if (
            typeof error === 'object' &&
            error !== null &&
            'name' in error &&
            (error.name === 'TimeoutError' || error.name === 'AbortError')
        ) {
            throw new Error(
                '서버 응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.',
                { cause: error },
            );
        }
        throw new Error(
            '서버에 연결하지 못했습니다. 입력 내용은 유지됩니다. 다시 시도해 주세요.',
            { cause: error },
        );
    }
}
async function csrf() {
    const response = await fetchSafely(
        '/api/v1/auth/csrf',
        {
            credentials: 'include',
        },
        READ_TIMEOUT_MS,
    );
    if (!response.ok) throw new ApiError(response.status);
    const body = (await response.json()) as { token: string };
    return body.token;
}
export async function call<T>(
    path: string,
    method = 'GET',
    body?: unknown,
    retry = true,
): Promise<T> {
    if (demoMode) {
        if (!requestAdapter)
            throw new Error('시연 요청 처리가 초기화되지 않았습니다.');
        return requestAdapter<T>(path, method, body);
    }
    return send<T>(path, method, body, retry, sessionGeneration);
}
async function send<T>(
    path: string,
    method: string,
    body: unknown,
    retry: boolean,
    generation: number,
): Promise<T> {
    requireSession(generation);
    const requestToken = accessToken;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (accessToken && !path.startsWith('/auth/'))
        headers.Authorization = 'Bearer ' + accessToken;
    if (method !== 'GET') headers['X-CSRF-TOKEN'] = await csrf();
    requireSession(generation);
    const response = await fetchSafely(
        '/api/v1' + path,
        {
            method,
            headers,
            credentials: 'include',
            body: body === undefined ? undefined : JSON.stringify(body),
        },
        method === 'GET'
            ? READ_TIMEOUT_MS
            : path === '/security/visitor'
              ? VERIFICATION_TIMEOUT_MS
              : undefined,
    );
    requireSession(generation);
    if (response.status === 401 && retry && !path.startsWith('/auth/')) {
        // A concurrent request may already have refreshed this same session.
        if (accessToken !== requestToken && accessToken !== null)
            return send<T>(path, method, body, false, generation);
        if (!refreshing) {
            const pending = send<{ accessToken: string }>(
                '/auth/refresh',
                'POST',
                undefined,
                false,
                generation,
            )
                .then((x) => {
                    requireSession(generation);
                    // Refresh rotates credentials without starting a new session.
                    accessToken = x.accessToken;
                })
                .finally(() => {
                    if (refreshing === pending) refreshing = null;
                });
            refreshing = pending;
        }
        try {
            await refreshing;
        } catch (error) {
            requireSession(generation);
            if (error instanceof ApiError && error.status === 401)
                expire(requestToken);
            throw error;
        }
        requireSession(generation);
        // Preserve a retried request's 403/409/network error; it is not a login failure.
        return send<T>(path, method, body, false, generation);
    }
    if (!response.ok) {
        const error = (await response.json().catch(() => ({}))) as {
            message?: string;
            code?: string;
        };
        requireSession(generation);
        if (response.status === 401 && !path.startsWith('/auth/'))
            expire(requestToken);
        if (error.code === 'HUMAN_VERIFICATION_REQUIRED')
            window.dispatchEvent(new Event(visitorVerificationRequiredEvent));
        throw new ApiError(response.status, error.message, error.code);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    requireSession(generation);
    return (text ? JSON.parse(text) : undefined) as T;
}
