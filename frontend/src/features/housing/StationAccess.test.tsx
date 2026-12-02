import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StationAccess } from './StationAccess';
const time = new Date('2026-12-01T01:00:00Z');
const access = {
    housingName: '서울가좌 행복주택',
    address: '서울 마포구 성암로 28',
    stationName: '가좌역',
    walkingMeters: 180,
    walkingSeconds: 140,
    sourceUrl: 'https://apply.lh.or.kr/',
    checkedAt: time.toISOString(),
    expiresAt: '2026-12-01T02:00:00Z',
};
afterEach(() => vi.useRealTimers());
it('shows the station badge and distance without extra detail text', () => {
    vi.useFakeTimers();
    vi.setSystemTime(time);
    render(<StationAccess entries={[access]} />);
    expect(screen.getByRole('img', { name: '가좌역' })).toBeInTheDocument();
    expect(screen.getByText('도보 180m')).toBeInTheDocument();
    expect(screen.queryByText('서울가좌 행복주택')).not.toBeInTheDocument();
    expect(screen.queryByText(access.address)).not.toBeInTheDocument();
    expect(
        screen.queryByText(/역까지 도보|TMAP 주소|약 3분/),
    ).not.toBeInTheDocument();
});
it('hides unknown, expired and exactly 1km rather than calling them near a station', () => {
    vi.useFakeTimers();
    vi.setSystemTime(time);
    const { container } = render(
        <StationAccess
            entries={[
                { ...access, walkingMeters: 1000 },
                { ...access, expiresAt: time.toISOString() },
            ]}
            compact
        />,
    );
    expect(container).toBeEmptyDOMElement();
});
it('removes the badge at expiry without requiring navigation or refresh', () => {
    vi.useFakeTimers();
    vi.setSystemTime(time);
    const { container } = render(
        <StationAccess
            entries={[
                {
                    ...access,
                    expiresAt: new Date(time.getTime() + 1000).toISOString(),
                },
            ]}
            compact
        />,
    );
    expect(
        screen.getByRole('group', { name: '역세권 안내' }),
    ).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1010));
    expect(container).toBeEmptyDOMElement();
});
it('keeps the station badge mounted while revealing distance with the card', () => {
    vi.useFakeTimers();
    vi.setSystemTime(time);
    const entries = [
        {
            ...access,
            stationName: '수원역[수도권1호선]',
            address: '경기도 수원시 팔달구 고등로 8',
        },
    ];
    const { rerender } = render(<StationAccess entries={entries} compact />);
    const badge = screen.getByRole('img', { name: '1호선 수인분당선 수원역' });
    const distance = screen.getByText('도보 180m');
    expect(badge).toBeInTheDocument();
    expect(screen.queryByText('서울가좌 행복주택')).not.toBeInTheDocument();
    expect(distance.closest('[aria-hidden]')).toHaveAttribute(
        'aria-hidden',
        'true',
    );
    rerender(<StationAccess entries={entries} compact expanded />);
    expect(screen.getByRole('img', { name: '1호선 수인분당선 수원역' })).toBe(
        badge,
    );
    expect(distance.closest('[aria-hidden]')).toHaveAttribute(
        'aria-hidden',
        'false',
    );
    rerender(<StationAccess entries={entries} compact />);
    expect(distance.closest('[aria-hidden]')).toHaveAttribute(
        'aria-hidden',
        'true',
    );
});
it('keeps unrecognized lines readable and does not invent Suwon transfer lines in another city', () => {
    vi.useFakeTimers();
    vi.setSystemTime(time);
    render(
        <StationAccess
            entries={[
                { ...access, stationName: '수원역[수도권1호선]' },
                {
                    ...access,
                    stationName: '새역[새노선]',
                    address: '다른 주소',
                },
            ]}
            compact
        />,
    );
    expect(
        screen.getByRole('img', { name: '1호선 수원역' }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole('img', { name: '새노선 새역' }),
    ).toBeInTheDocument();
    expect(
        screen.queryByRole('img', { name: /수인분당선/ }),
    ).not.toBeInTheDocument();
});
it('expires cached results received after the clock has advanced', () => {
    vi.useFakeTimers();
    vi.setSystemTime(time);
    const { container, rerender } = render(<StationAccess compact />);
    vi.setSystemTime(new Date(time.getTime() + 2 * 3600_000));
    rerender(<StationAccess entries={[access]} compact />);
    act(() => vi.advanceTimersByTime(10));
    expect(container).toBeEmptyDOMElement();
});
