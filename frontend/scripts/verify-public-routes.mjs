import assert from 'node:assert/strict';

export async function verifyPublicRoutes(page, id, width, personalState) {
    const routes = [
        ['/guide', page.getByRole('searchbox', { name: '가이드 검색' })],
        [
            '/notices',
            page.getByRole('button', { name: '준비 검증 공고', exact: true }),
        ],
        [
            '/notices/' + id,
            page.getByText('준비 검증 공고', { exact: true }).first(),
        ],
    ];
    if (width === 390) routes.reverse();
    const before = personalState();
    const visits = [];
    for (const [route, ready] of routes) {
        const start = performance.now();
        const response = await page.goto(route);
        assert.equal(response?.status(), 200);
        await ready.waitFor();
        visits.push({
            route: route.replace(id, ':noticeId'),
            readyMs: Math.round(performance.now() - start),
        });
    }
    await page.goBack();
    await routes[1][1].waitFor();
    assert.equal(new URL(page.url()).pathname, routes[1][0]);
    assert.deepEqual(personalState(), before);
    return visits;
}
