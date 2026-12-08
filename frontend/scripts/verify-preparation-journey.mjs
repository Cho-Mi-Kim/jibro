import assert from 'node:assert/strict';
import path from 'node:path';
import { verifyLifecycle } from './verify-preparation-lifecycle.mjs';
import {
    registerAccount,
    verifyAccountSwitch,
} from './verify-preparation-account.mjs';

export async function verifyJourney(
    page,
    { id, width, evidence, personalState, step },
) {
    const choice = '/notices/' + id + '/check?version=1';
    step('A 가입 및 내 준비 저장');
    const signupStart = performance.now();
    await page.goto('/signup');
    await page.getByRole('textbox').first().waitFor();
    const signupFormMs = Math.round(performance.now() - signupStart);
    await registerAccount(page, 'verify-' + width + '@example.invalid');
    await page.goto(choice);
    await page.getByRole('button', { name: '저장하고 이어하기' }).click();
    const count = page.getByRole('spinbutton');
    await count.fill('2');
    const edit = page.url();
    await page.getByRole('button', { name: '다음', exact: true }).click();
    await page.waitForURL('**/conditions/result');
    const reloadStart = performance.now();
    await page.reload();
    await page.goto(edit);
    await count.waitFor();
    const savedFormReloadMs = Math.round(performance.now() - reloadStart);
    const saved = await count.inputValue();
    assert.equal(saved, '2');
    const before = personalState();
    const preparationId = new URL(edit).pathname.split('/')[2];
    assert.equal(
        before.preparations.find((row) => row.id === preparationId)?.snapshot
            .preparation.answers.household,
        2,
    );
    await page.screenshot({
        path: path.join(evidence, 'saved-' + width + '.png'),
    });
    await page.goto(choice);
    await page
        .getByRole('button', { name: '저장하지 않고 이번만 확인' })
        .click();
    step('A의 저장 답변 자동 입력 및 일회성 평가');
    await page.getByText('이전 답변을 불러왔어요', { exact: true }).waitFor();
    assert.equal(await count.inputValue(), '2');
    await count.fill('3');
    const evaluated = page.waitForResponse(
        (response) =>
            response.url().endsWith('/check-once') &&
            response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: '결과 확인' }).click();
    const response = await evaluated;
    assert.equal(response.status(), 200);
    const oneTime = (await response.json()).answers.household;
    assert.equal(oneTime, 3);
    await page.getByText('이번 조건 확인 결과', { exact: true }).waitFor();
    await page.getByText('내 답변: 3 명', { exact: true }).waitFor();
    assert.deepEqual(personalState(), before);
    await page.screenshot({
        path: path.join(evidence, 'once-' + width + '.png'),
    });
    step('새로고침 및 뒤로·앞으로 이동');
    await page.reload();
    await count.waitFor();
    assert.notEqual(await count.inputValue(), '3');
    await count.fill('3');
    const onceUrl = page.url();
    await page.goBack();
    await page
        .getByRole('button', { name: '저장하지 않고 이번만 확인' })
        .waitFor();
    await page.goForward();
    assert.equal(page.url(), onceUrl);
    await count.waitFor();
    assert.notEqual(await count.inputValue(), '3');
    assert.equal(
        await page.getByText('이번 조건 확인 결과', { exact: true }).count(),
        0,
    );
    assert.deepEqual(personalState(), before);
    await page.goto(edit);
    await count.waitFor();
    const restored = await count.inputValue();
    assert.equal(restored, '2');
    assert.deepEqual(personalState(), before);
    const accountSwitch = await verifyAccountSwitch(page, {
        choice,
        width,
        evidence,
        personalState,
        step,
    });
    const lifecycle = await verifyLifecycle(page, {
        id,
        width,
        evidence,
        personalState,
        step,
    });
    return {
        timingsMs: { signupFormMs, savedFormReloadMs },
        lifecycle,
        historyNavigationCleared: true,
        accountSwitch,
        saved: Number(saved),
        oneTime,
        restored: Number(restored),
        preparationAndHistoryUnchanged: true,
    };
}
