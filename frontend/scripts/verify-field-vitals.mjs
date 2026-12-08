import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const built = await build({
    root,
    configFile: false,
    logLevel: 'error',
    build: {
        write: false,
        lib: {
            entry: path.join(root, 'src/features/analytics/analytics.ts'),
            name: 'JibroAnalytics',
            formats: ['iife'],
        },
    },
});
const script = (Array.isArray(built) ? built[0] : built).output.find(
    (file) => file.type === 'chunk',
).code;
const origin = 'https://jibro.live';
const browser = await chromium.launch({
    channel: process.platform === 'win32' ? 'msedge' : undefined,
});
const rows = [];

async function visit(version, scenario) {
    const context = await browser.newContext();
    try {
        await context.addInitScript(
            ({ scenario }) => {
                if (!location.hostname.endsWith('jibro.live')) return;
                const key = scenario === 'legacy' ? 'v1' : 'v2';
                const value = scenario === 'denied' ? 'denied' : 'granted';
                localStorage.setItem(
                    'jibro:analytics-consent:' + key,
                    JSON.stringify({ value, at: Date.now() - 60000 }),
                );
                const queue = [];
                window.dataLayer = queue;
                queue.push = function (...items) {
                    for (const item of items) {
                        if (
                            item[0] !== 'event' ||
                            !item[1].startsWith('jibro_')
                        )
                            continue;
                        const events = JSON.parse(
                            sessionStorage.getItem('events') || '[]',
                        );
                        events.push([item[1], item[2]]);
                        sessionStorage.setItem(
                            'events',
                            JSON.stringify(events),
                        );
                    }
                    return Array.prototype.push.apply(this, items);
                };
            },
            { scenario },
        );
        await context.route('**/*', async (route) => {
            const url = new URL(route.request().url());
            if (url.origin !== origin) {
                assert.equal(url.origin, 'https://www.googletagmanager.com');
                return route.fulfill({
                    contentType: 'text/javascript',
                    body: '',
                });
            }
            if (url.pathname === '/client.js')
                return route.fulfill({
                    contentType: 'text/javascript',
                    body: script,
                });
            if (url.pathname === '/done')
                return route.fulfill({
                    contentType: 'text/html',
                    body: '<title>Done</title>',
                });
            return route.fulfill({
                contentType: 'text/html',
                body: `<!doctype html><meta name="jibro-web-version" content="${version}">
                <h1>Public guide</h1><button>Open guide</button><p>Guide content</p>
                <script src="/client.js"></script><script>
                const { AnalyticsClient, readAnalyticsConsent } = JibroAnalytics;
                window.client = new AnalyticsClient('G-TEST123', location.origin, 'GTM-TEST123');
                client.update(readAnalyticsConsent(), location.pathname);
                document.querySelector('button').onclick = () => {
                    const start = performance.now();
                    while (performance.now() - start < 135) {}
                    document.querySelector('p').textContent = 'Opened';
                };
                </script>`,
            });
        });
        const page = await context.newPage();
        await page.goto(origin + '/guide?q=private-query');
        if (scenario === 'withdraw' || scenario === 'private-route') {
            await page.evaluate((scenario) => {
                if (scenario === 'withdraw') {
                    window.JibroAnalytics.saveAnalyticsConsent('denied');
                    window.client.update('denied', location.pathname);
                } else {
                    history.pushState(null, '', '/preparations/private-id');
                    window.client.update('granted', location.pathname);
                    history.pushState(null, '', '/guide');
                    window.client.update('granted', location.pathname);
                }
            }, scenario);
        }
        await page.waitForFunction(
            () => performance.getEntriesByType('paint').length > 0,
        );
        await page.getByRole('button').click();
        await page.waitForFunction(
            () => document.querySelector('p').textContent === 'Opened',
        );
        await page.evaluate(
            () =>
                new Promise((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(resolve)),
                ),
        );
        await page.goto(origin + '/done');
        const events = await page.evaluate(() =>
            JSON.parse(sessionStorage.getItem('events') || '[]'),
        );
        if (scenario !== 'granted') return assert.deepEqual(events, []);
        assert.deepEqual(events.map(([name]) => name).sort(), [
            'jibro_cls',
            'jibro_inp',
            'jibro_lcp',
        ]);
        for (const [event, fields] of events) {
            assert.deepEqual(Object.keys(fields).sort(), [
                'page_location',
                'page_referrer',
                'page_title',
                'send_to',
                'vital_bucket',
                'web_release',
            ]);
            assert.equal(fields.web_release, version);
            assert.equal(fields.page_location, origin + '/guide');
            assert.match(fields.vital_bucket, /^(le|gt)_\d+$/);
            rows.push({
                dimensionValues: [event, version, fields.vital_bucket].map(
                    (value) => ({ value }),
                ),
                metricValues: [{ value: '1' }],
            });
        }
    } finally {
        await context.close();
    }
}

try {
    const first = 'w' + 'a'.repeat(32),
        second = 'w' + 'b'.repeat(32);
    for (const scenario of [
        'denied',
        'legacy',
        'withdraw',
        'private-route',
        'granted',
    ])
        await visit(first, scenario);
    await visit(second, 'granted');
    const output = execFileSync(
        process.platform === 'win32' ? 'python' : 'python3',
        [
            '-c',
            'import sys,json;from web_vitals_report import summarize;print(json.dumps(summarize(json.load(sys.stdin))))',
        ],
        {
            cwd: path.resolve(root, '../scripts/ops'),
            input: JSON.stringify(rows),
            encoding: 'utf8',
        },
    );
    const { byVersion, unattributedSamples } = JSON.parse(output);
    assert.equal(byVersion.length, 6);
    assert.equal(unattributedSamples, 0);
    assert.ok(byVersion.every((row) => row.samples === 1));
    console.log(output.trim());
} finally {
    await browser.close();
}
