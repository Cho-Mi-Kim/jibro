import assert from 'node:assert/strict';
import path from 'node:path';

export const verificationPassword = 'Journey-test-2026!';

export async function openFixtureNotice(page, searchForId) {
    const menu = page.getByRole('navigation', { name: '주 메뉴', exact: true });
    await menu.getByRole('link', { name: '공고', exact: true }).click();
    if (searchForId) {
        const search = page.getByRole('search');
        const submitSearch = async (keyword) => {
            await search.getByLabel('공고 검색').fill(keyword);
            const response = page.waitForResponse((response) => {
                const url = new URL(response.url());
                return (
                    url.pathname === '/api/v1/notices' &&
                    url.searchParams.get('keyword') === keyword
                );
            });
            await search
                .getByRole('button', { name: '검색', exact: true })
                .click();
            const list = await response;
            assert.equal(list.status(), 200);
            return (await list.json()).items.map((notice) => notice.id);
        };
        assert.deepEqual(await submitSearch('없는공고-' + searchForId), []);
        await page
            .getByRole('heading', { name: '조건에 맞는 공고가 없어요' })
            .waitFor();
        assert.deepEqual(await submitSearch('준비 검증 공고'), [searchForId]);
    }
    const title = page.getByRole('button', {
        name: '준비 검증 공고',
        exact: true,
    });
    if ((await title.getAttribute('aria-expanded')) !== 'true')
        await title.click();
    await page.getByRole('link', { name: '공고 자세히 보기' }).click();
    if (searchForId) {
        await page.waitForURL(
            (url) => url.pathname === '/notices/' + searchForId,
        );
        await page.reload();
        await page.getByText('준비 검증 공고', { exact: true }).waitFor();
    }
}

export async function registerAccount(page, email) {
    await page.locator('input[name=name]').fill('검증 사용자');
    await page.locator('input[name=email]').fill(email);
    await page.locator('input[name=password]').fill(verificationPassword);
    await page
        .locator('input[name=confirmPassword]')
        .fill(verificationPassword);
    await page.getByRole('button', { name: '가입 후 로그인' }).click();
    await page.waitForURL((url) => url.pathname !== '/signup');
    const regionSaved = page.waitForResponse(
        (response) =>
            response.request().method() === 'PUT' &&
            new URL(response.url()).pathname.endsWith('/regions'),
    );
    await page.getByRole('button', { name: '나중에 할게요' }).click();
    assert.equal((await regionSaved).status(), 200);
    await page
        .getByRole('dialog', { name: '관심 지역을 설정할까요?' })
        .waitFor({ state: 'hidden' });
}

export async function verifyAccountSwitch(
    page,
    { choice, width, evidence, personalState, step },
) {
    const before = personalState();
    const count = page.getByRole('spinbutton');
    const menu = page.getByRole('navigation', { name: '주 메뉴', exact: true });
    const once = page.getByRole('button', {
        name: '저장하지 않고 이번만 확인',
    });
    // Hold the delivery of the real response in this document across SPA navigations.
    step('A의 실제 답변 조회 응답 보류');
    await page.goto(choice);
    await page.evaluate(() => {
        const fetch = window.fetch.bind(window);
        let release;
        const gate = new Promise((resolve) => {
            release = resolve;
        });
        window.preparationProof = { release, caught: false };
        window.fetch = async (...args) => {
            const response = await fetch(...args);
            if (
                !window.preparationProof.caught &&
                new URL(response.url).pathname.endsWith(
                    '/preparations/answer-memory',
                )
            ) {
                window.preparationProof.caught = true;
                window.preparationProof.history = await response.clone().json();
                await gate;
                window.preparationProof.delivered = true;
            }
            return response;
        };
    });
    await once.click();
    await page.waitForFunction(() => !!window.preparationProof.history);
    assert.ok(
        await page.evaluate(() =>
            window.preparationProof.history.some(
                (record) => record.answers.household === 2,
            ),
        ),
        'A must own a saved answer before switching accounts',
    );

    step('A 로그아웃 및 B 가입');
    await menu.getByRole('link', { name: '마이' }).click();
    await page.getByRole('button', { name: '로그아웃', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/');
    await menu.getByRole('link', { name: '마이' }).click();
    await page.getByText('로그인', { exact: true }).click();
    await page.getByRole('link', { name: '이메일로 회원가입' }).click();
    await registerAccount(page, 'verify-b-' + width + '@example.invalid');

    await page.evaluate(() => {
        const proof = window.preparationProof;
        proof.staleFrames = [];
        proof.sampled = 0;
        const sample = () => {
            if (location.pathname.endsWith('/check/once')) {
                const field = document.querySelector('input[type=number]');
                if (field) {
                    proof.sampled++;
                    if (
                        ['2', '3'].includes(field.value) ||
                        document.body.textContent.includes(
                            '이전 답변을 불러왔어요',
                        )
                    )
                        proof.staleFrames.push(field.value);
                }
            }
            proof.frame = requestAnimationFrame(sample);
        };
        sample();
    });
    await openFixtureNotice(page);
    await page.getByRole('button', { name: '내 조건 확인하기' }).click();
    step('B의 빈 답변 목록 확인 후 A 응답 전달');
    const bResponse = page.waitForResponse((response) =>
        new URL(response.url()).pathname.endsWith(
            '/preparations/answer-memory',
        ),
    );
    await once.click();
    const bHistory = await bResponse;
    assert.equal(bHistory.status(), 200);
    assert.deepEqual(await bHistory.json(), []);
    await count.waitFor();
    assert.equal(await count.inputValue(), '');
    await page.evaluate(() => window.preparationProof.release());
    await page.waitForFunction(() => window.preparationProof.delivered);
    await page.evaluate(
        () =>
            new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
    );
    assert.equal(await count.inputValue(), '');
    const frames = await page.evaluate(() => {
        const proof = window.preparationProof;
        cancelAnimationFrame(proof.frame);
        return { sampled: proof.sampled, stale: proof.staleFrames };
    });
    assert.ok(frames.sampled > 0);
    assert.deepEqual(frames.stale, []);
    assert.deepEqual(personalState(), before);
    await page.screenshot({
        path: path.join(evidence, 'account-switch-' + width + '.png'),
    });
    return {
        priorResponseDelivered: true,
        staleFrames: frames.stale.length,
        newAccountHistoryEmpty: true,
    };
}
