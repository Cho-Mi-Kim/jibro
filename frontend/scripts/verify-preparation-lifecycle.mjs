import assert from 'node:assert/strict';
import path from 'node:path';
import {
    openFixtureNotice,
    verificationPassword,
} from './verify-preparation-account.mjs';

export async function verifyLifecycle(
    page,
    { id, width, evidence, personalState, step },
) {
    const before = personalState();
    const note = '복원 후 확인할 메모';
    const menu = page.getByRole('navigation', { name: '주 메뉴', exact: true });
    const button = (name) => page.getByRole('button', { name, exact: true });
    async function openArchive() {
        await menu.getByRole('link', { name: '마이', exact: true }).click();
        await page
            .getByRole('link', { name: '완료 여정 보관', exact: true })
            .click();
        await page.getByRole('heading', { name: '보관 기록' }).waitFor();
    }
    async function archive() {
        await openArchive();
        await page
            .getByRole('region', { name: '준비 기록 보관' })
            .getByRole('textbox', { name: /메모/ })
            .fill(note);
        await button('이 준비 건 보관').click();
        await page
            .getByRole('region', { name: '보관 기록' })
            .getByText(note, { exact: true })
            .waitFor();
    }

    step('공고 상세에서 B의 내 준비 생성·이어하기');
    await page.goto('/notices/' + id);
    await button('내 조건 확인하기').click();
    await button('저장하고 이어하기').click();
    const field = page.getByRole('spinbutton');
    await field.fill('4');
    const preparationId = new URL(page.url()).pathname.split('/')[2];
    const record = () =>
        personalState().preparations.find((row) => row.id === preparationId);
    await button('다음').click();
    await page.waitForURL('**/conditions/result');
    await page.getByRole('link', { name: '내 준비 목록 보기' }).click();
    const saved = record();
    assert.equal(saved.snapshot.preparation.answers.household, 4);
    assert.equal(saved.archived_at, null);
    assert.ok(!before.preparations.some((row) => row.id === preparationId));
    step('없는 공고 검색 → 제목 검색 → 상세 새로고침 → 기존 준비 재개');
    const beforeResume = personalState();
    await openFixtureNotice(page, id);
    await button('준비 이어하기').click();
    await page.waitForURL('**/preparations/' + preparationId);
    assert.deepEqual(personalState(), beforeResume);

    step('보관 후 공고 상세와 이전 안내 확인');
    await archive();
    const archived = record();
    assert.ok(archived.archived_at);
    assert.equal(archived.takeaway, note);
    assert.equal(archived.revision, saved.revision + 1);
    assert.deepEqual(
        archived.snapshot.preparation.answers,
        saved.snapshot.preparation.answers,
    );
    await page.screenshot({
        path: path.join(evidence, 'archived-' + width + '.png'),
    });
    await page.getByRole('link', { name: '이전 안내와 답변' }).click();
    await page.getByText('보관한 여정의 이전 기록을 보고 있습니다.').waitFor();
    await openFixtureNotice(page);
    await button('내 조건 확인하기').waitFor();
    assert.equal(await button('준비 이어하기').count(), 0);

    step('복원 후 같은 준비의 답변과 메모 확인');
    await openArchive();
    await button('내 준비로 복원').click();
    await page.getByText('내 준비로 복원했습니다.', { exact: true }).waitFor();
    await page.getByText('아직 보관한 준비가 없어요.').waitFor();
    const restored = record();
    assert.equal(restored.archived_at, null);
    assert.equal(restored.revision, archived.revision + 1);
    assert.equal(restored.takeaway, note);
    assert.deepEqual(
        restored.snapshot.preparation.answers,
        saved.snapshot.preparation.answers,
    );
    await openFixtureNotice(page);
    await button('준비 이어하기').click();
    await page.waitForURL('**/preparations/' + preparationId);

    const deleteFrom = width === 360 ? '내 준비' : '보관함';
    step(deleteFrom + '에서 삭제 취소·확인 및 남은 기록 대조');
    if (deleteFrom === '보관함') await archive();
    const beforeCancel = personalState();
    await button('준비 기록 삭제').click();
    const dialog = page.getByRole('dialog', {
        name: '준비 기록을 삭제할까요?',
    });
    assert.equal(
        await dialog.getByRole('button', { name: '영구 삭제' }).isEnabled(),
        false,
    );
    await dialog.getByRole('button', { name: '취소' }).click();
    assert.deepEqual(personalState(), beforeCancel);
    await button('준비 기록 삭제').click();
    await dialog.getByLabel('현재 비밀번호').fill(verificationPassword);
    await dialog.getByPlaceholder('준비 삭제').fill('준비 삭제');
    const deleted = page.waitForResponse(
        (response) =>
            response.request().method() === 'DELETE' &&
            new URL(response.url()).pathname ===
                '/api/v1/preparations/' + preparationId,
    );
    await dialog.getByRole('button', { name: '영구 삭제' }).click();
    assert.ok((await deleted).ok());
    await dialog.waitFor({ state: 'hidden' });
    assert.deepEqual(personalState(), before);
    await openFixtureNotice(page);
    await button('내 조건 확인하기').waitFor();
    assert.equal(await button('준비 이어하기').count(), 0);
    await openArchive();
    await page.getByText('아직 보관한 준비가 없어요.').waitFor();
    await page.screenshot({
        path: path.join(evidence, 'deleted-' + width + '.png'),
    });
    return {
        searchResume: {
            noticeId: id,
            preparationId,
            savedAnswer: saved.snapshot.preparation.answers.household,
        },
        savedAnswer: 4,
        restoredAnswer: restored.snapshot.preparation.answers.household,
        memoPreserved: true,
        deleteFrom,
        cancellationPreservedRecords: true,
        otherRecordsUnchanged: true,
    };
}
