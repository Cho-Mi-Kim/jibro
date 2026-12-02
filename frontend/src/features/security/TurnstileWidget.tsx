import { useEffect, useRef } from 'react';

type Turnstile = {
    render: (
        element: HTMLElement,
        options: {
            sitekey: string;
            action: string;
            language: string;
            size: string;
            theme: string;
            retry: 'auto';
            'retry-interval': number;
            'refresh-expired': 'auto';
            'refresh-timeout': 'auto';
            callback: (token: string) => void;
            'error-callback': (code: string) => boolean;
            'expired-callback': () => void;
            'timeout-callback': () => void;
        },
    ) => string;
    remove: (id: string) => void;
};
declare global {
    interface Window {
        turnstile?: Turnstile;
        jibroTurnstileLoaded?: () => void;
    }
}
let loading: Promise<Turnstile> | undefined;
function loadTurnstile() {
    if (loading) return loading;
    if (window.turnstile) return Promise.resolve(window.turnstile);
    loading ??= new Promise<Turnstile>((resolve, reject) => {
        let settled = false;
        const script = document.createElement('script');
        script.src =
            'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=jibroTurnstileLoaded';
        script.async = true;
        const fail = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            script.onerror = null;
            delete window.jibroTurnstileLoaded;
            script.remove();
            loading = undefined;
            reject(new Error('Cloudflare 확인 화면을 불러오지 못했어요.'));
        };
        const timeout = setTimeout(fail, 30000);
        script.onerror = fail;
        window.jibroTurnstileLoaded = () => {
            if (settled) return;
            const api = window.turnstile;
            if (!api) {
                fail();
                return;
            }
            settled = true;
            clearTimeout(timeout);
            script.onerror = null;
            delete window.jibroTurnstileLoaded;
            resolve(api);
        };
        // The async SDK uses its onload callback; ready() rejects async scripts.
        document.head.append(script);
    });
    // Share only the in-flight load, including React StrictMode mounts.
    const current = loading;
    void current.then(
        () => {
            loading = undefined;
        },
        () => {
            loading = undefined;
        },
    );
    return current;
}

export function TurnstileWidget({
    siteKey,
    onToken,
    onError,
}: {
    siteKey: string;
    onToken: (token: string) => void;
    onError: (code: string) => void;
}) {
    const container = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let cancelled = false;
        let widget: string | undefined;
        let api: Turnstile | undefined;
        void loadTurnstile()
            .then((turnstile) => {
                if (cancelled || !container.current) return;
                api = turnstile;
                widget = api.render(container.current, {
                    sitekey: siteKey,
                    action: 'site_entry',
                    language: 'ko',
                    size: 'flexible',
                    theme: 'auto',
                    retry: 'auto',
                    'retry-interval': 8000,
                    'refresh-expired': 'auto',
                    'refresh-timeout': 'auto',
                    callback: (token) => {
                        if (!cancelled) onToken(token);
                    },
                    'error-callback': (code) => {
                        if (!cancelled) onError(code);
                        return true;
                    },
                    'expired-callback': () => {
                        if (!cancelled) onError('expired');
                    },
                    'timeout-callback': () => {
                        if (!cancelled) onError('timeout');
                    },
                });
            })
            .catch(() => {
                if (!cancelled) onError('load-failed');
            });
        return () => {
            cancelled = true;
            if (widget !== undefined) api?.remove(widget);
        };
    }, [siteKey, onToken, onError]);
    return <div ref={container} aria-label="Cloudflare 사람 확인" />;
}
