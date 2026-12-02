import { regionFilterLabel } from './noticeRegions';

/** URL choices override account defaults; defaults are not copied into navigation URLs. */
export function preferredNoticeFilters(
    search: URLSearchParams,
    preferred: string[] = [],
) {
    const params = new URLSearchParams(search);
    const explicit = params.has('region') || params.has('regionScope');
    const regions = explicit ? params.getAll('region') : preferred;
    params.delete('region');
    for (const region of new Set(regions.map(regionFilterLabel)))
        params.append('region', region);
    return { params, usesPreferred: !explicit && regions.length > 0 };
}
