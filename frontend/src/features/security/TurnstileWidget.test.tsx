import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { TurnstileWidget } from './TurnstileWidget';

afterEach(() => {
    cleanup();
    delete window.turnstile;
    document
        .querySelectorAll('script[src*="challenges.cloudflare.com"]')
        .forEach((script) => script.remove());
    vi.useRealTimers();
});

it('공식 위젯에 사이트 진입 용도와 한국어를 전달하고 해제 후 콜백은 실행하지 않는다', async () => {
    const renderWidget = vi.fn().mockReturnValue('widget');
    const remove = vi.fn();
    window.turnstile = {
        render: renderWidget,
        remove,
    };
    const onToken = vi.fn();
    const onError = vi.fn();
    const view = render(
        <TurnstileWidget
            siteKey="public-key"
            onToken={onToken}
            onError={onError}
        />,
    );
    await waitFor(() => expect(renderWidget).toHaveBeenCalledOnce());
    const options = renderWidget.mock.calls[0][1];
    expect(options).toMatchObject({
        sitekey: 'public-key',
        action: 'site_entry',
        language: 'ko',
        size: 'flexible',
    });
    options.callback('token');
    expect(onToken).toHaveBeenCalledWith('token');
    options['expired-callback']();
    expect(onError).toHaveBeenCalledWith('expired');
    expect(options['error-callback']('200500')).toBe(true);
    expect(onError).toHaveBeenLastCalledWith('200500');
    expect(options).toMatchObject({
        retry: 'auto',
        'refresh-expired': 'auto',
        'refresh-timeout': 'auto',
    });
    view.unmount();
    expect(remove).toHaveBeenCalledWith('widget');
    options.callback('stale-token');
    expect(onToken).toHaveBeenCalledOnce();
});

it('API 초기화가 늦으면 준비될 때까지 기다리고 해제된 화면에는 위젯을 만들지 않는다', async () => {
    const renderWidget = vi.fn().mockReturnValue('late-widget');
    const props = { siteKey: 'public-key', onToken: vi.fn(), onError: vi.fn() };
    const view = render(<TurnstileWidget {...props} />);
    const script = document.querySelector(
        'script[src*="challenges.cloudflare.com"]',
    ) as HTMLScriptElement;
    expect(new URL(script.src).searchParams.get('onload')).toBe(
        'jibroTurnstileLoaded',
    );
    expect(script.async).toBe(true);
    await act(async () => script.dispatchEvent(new Event('load')));
    expect(renderWidget).not.toHaveBeenCalled();
    view.unmount();
    window.turnstile = { render: renderWidget, remove: vi.fn() };
    await act(async () => window.jibroTurnstileLoaded?.());
    expect(renderWidget).not.toHaveBeenCalled();
    expect(props.onError).not.toHaveBeenCalled();
});

it('차단된 스크립트는 오류를 알리고 다음 시도에서 다시 불러온다', async () => {
    const onError = vi.fn();
    const props = { siteKey: 'public-key', onToken: vi.fn(), onError };
    const view = render(<TurnstileWidget {...props} />);
    const script = document.querySelector(
        'script[src*="challenges.cloudflare.com"]',
    )!;
    await act(async () => script.dispatchEvent(new Event('error')));
    expect(onError).toHaveBeenCalledWith('load-failed');
    expect(script.isConnected).toBe(false);
    view.unmount();
    const next = render(<TurnstileWidget {...props} />);
    const retryScript = document.querySelector(
        'script[src*="challenges.cloudflare.com"]',
    )!;
    expect(retryScript).not.toBe(script);
    const renderWidget = vi.fn().mockReturnValue('retry-widget');
    window.turnstile = {
        render: renderWidget,
        remove: vi.fn(),
    };
    await act(async () => window.jibroTurnstileLoaded?.());
    expect(renderWidget).toHaveBeenCalledOnce();
    next.unmount();
});

it('스크립트 응답이 없어도 제한 시간이 지나면 다시 시도할 수 있다', async () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    render(
        <TurnstileWidget
            siteKey="public-key"
            onToken={vi.fn()}
            onError={onError}
        />,
    );
    await act(async () => vi.advanceTimersByTimeAsync(30000));
    expect(onError).toHaveBeenCalledWith('load-failed');
    expect(
        document.querySelector('script[src*="challenges.cloudflare.com"]'),
    ).toBeNull();
});
