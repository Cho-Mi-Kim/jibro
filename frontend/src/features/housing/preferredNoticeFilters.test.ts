import { expect, it } from 'vitest';
import { preferredNoticeFilters } from './preferredNoticeFilters';

it('uses account regions only when no explicit region choice exists', () => {
    const result = preferredNoticeFilters(new URLSearchParams('keyword=임대'), [
        '대구',
        '경북',
    ]);
    expect(result.params.getAll('region')).toEqual(['대구', '경북']);
    expect(result.params.get('keyword')).toBe('임대');
    expect(result.usesPreferred).toBe(true);
    expect(
        preferredNoticeFilters(new URLSearchParams(), []).params.has('region'),
    ).toBe(false);
});
it('preserves temporary all-region and custom filters without changing the account', () => {
    expect(
        preferredNoticeFilters(new URLSearchParams('regionScope=all'), [
            '경기',
        ]).params.has('region'),
    ).toBe(false);
    expect(
        preferredNoticeFilters(new URLSearchParams('region=서울특별시'), [
            '경기',
        ]).params.getAll('region'),
    ).toEqual(['서울']);
});
