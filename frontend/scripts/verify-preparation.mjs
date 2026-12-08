import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { once } from 'node:events';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';
import { verifyPublicRoutes } from './verify-public-routes.mjs';
import { verifyJourney } from './verify-preparation-journey.mjs';

const frontend = fileURLToPath(new URL('../', import.meta.url));
const root = path.dirname(path.resolve(frontend));
const jar = path.resolve(process.argv[2] ?? '');
const packagedWeb = process.argv[3] && path.resolve(process.argv[3]);
assert.ok(
    process.argv[2] && jar.endsWith('.jar') && existsSync(jar),
    'Pass the current bootJar path',
);
const db = new URL((process.env.TEST_DB_URL ?? '').replace(/^jdbc:/, ''));
assert.ok(
    db.protocol === 'postgresql:' &&
        ['localhost', '127.0.0.1'].includes(db.hostname) &&
        db.pathname === '/jibro_test' &&
        !db.search,
    'Expected a loopback jibro_test database',
);
const schema = 'jibro_verify_' + randomUUID().replaceAll('-', '');
const evidence =
    process.env.JIBRO_VERIFY_EVIDENCE ||
    path.join(root, '.tools', 'verification', schema);
await mkdir(evidence, { recursive: true });
const localPsql = path.join(root, '.tools/pgsql/bin/psql.exe');
const psql = existsSync(localPsql) ? localPsql : 'psql';
function sql(statement) {
    return execFileSync(
        psql,
        [
            '-X',
            '-w',
            '-qAt',
            '-v',
            'ON_ERROR_STOP=1',
            '-h',
            db.hostname,
            '-p',
            db.port || '5432',
            '-U',
            process.env.DB_USERNAME,
            '-d',
            'jibro_test',
        ],
        {
            windowsHide: true,
            encoding: 'utf8',
            input: statement,
            env: {
                ...process.env,
                PGPASSWORD: process.env.DB_PASSWORD,
                PGCLIENTENCODING: 'UTF8',
                PGOPTIONS: '',
            },
        },
    ).trim();
}
function personalState() {
    function rows(table) {
        return JSON.parse(
            sql(
                `SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY id), '[]') FROM ${schema}.${table} t`,
            ),
        );
    }
    return {
        preparations: rows('preparation'),
        history: rows('preparation_history'),
    };
}
const report = {
    status: 'failed',
    jarSHA256: createHash('sha256')
        .update(await readFile(jar))
        .digest('hex'),
    journeys: [],
};
let backend,
    browser,
    server,
    page,
    created = false;
const log = createWriteStream(path.join(evidence, 'backend.log'));
try {
    sql(`CREATE SCHEMA ${schema}`);
    created = true;
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([k]) =>
            /^(path|systemroot|windir|temp|tmp|home|userprofile|java_home|lang)$/i.test(
                k,
            ),
        ),
    );
    backend = spawn(
        'java',
        [
            '-jar',
            jar,
            '--server.port=0',
            '--server.address=127.0.0.1',
            '--spring.flyway.default-schema=' + schema,
            '--app.guide-refresh.enabled=false',
            '--app.collection.automatic-followup-enabled=false',
            '--app.collection.automatic-correction-enabled=false',
            '--app.housing-supply.enabled=false',
        ],
        {
            cwd: evidence,
            windowsHide: true,
            env: {
                ...env,
                DB_URL: 'jdbc:' + db.href + '?currentSchema=' + schema,
                DB_USERNAME: process.env.DB_USERNAME,
                DB_PASSWORD: process.env.DB_PASSWORD,
                JWT_SECRET: randomUUID() + randomUUID(),
                AUTH_SECURE_COOKIE: 'false',
            },
        },
    );
    backend.stdout.pipe(log, { end: false });
    backend.stderr.pipe(log, { end: false });
    const port = await new Promise((resolve, reject) => {
        const lines = createInterface({ input: backend.stdout });
        const timer = setTimeout(
            () => finish(new Error('Backend startup timeout')),
            120000,
        );
        const exited = (code) =>
            finish(new Error('Backend exited during startup: ' + code));
        function finish(error, value) {
            clearTimeout(timer);
            lines.close();
            backend.off('exit', exited);
            backend.off('error', finish);
            if (error) reject(error);
            else resolve(value);
        }
        backend.once('exit', exited);
        backend.once('error', finish);
        lines.on('line', (line) => {
            const match = line.match(/Tomcat started on port (\d+)/i);
            if (match) finish(null, Number(match[1]));
        });
    });
    const id = randomUUID();
    sql(
        `SET search_path TO ${schema};\n` +
            (
                await readFile(
                    new URL('./preparation-journey.sql', import.meta.url),
                    'utf8',
                )
            ).replaceAll('FIXTURE_NOTICE_ID', id),
    );
    const target = 'http://127.0.0.1:' + port;
    const listener = {
        host: '127.0.0.1',
        port: Number(process.env.JIBRO_VERIFY_PORT ?? (packagedWeb ? 0 : 5183)),
        strictPort: true,
        proxy: { '/api': { target, changeOrigin: true } },
    };
    if (packagedWeb) {
        server = await preview({
            configFile: false,
            root: packagedWeb,
            logLevel: 'error',
            build: { outDir: packagedWeb },
            preview: listener,
        });
    } else {
        process.env.VITE_API_MODE = 'server';
        server = await createServer({
            root: frontend,
            logLevel: 'error',
            cacheDir: path.join(frontend, 'node_modules/.vite-verification'),
            server: listener,
        });
        await server.listen();
    }
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    if (packagedWeb) {
        const index = await readFile(path.join(packagedWeb, 'index.html'));
        const entry = await fetch(origin + '/index.html', {
            headers: { Range: 'bytes=0-' },
        });
        assert.equal(
            entry.status,
            206,
            'Expected the complete static index file as a byte range',
        );
        report.servedIndexSHA256 = createHash('sha256')
            .update(Buffer.from(await entry.arrayBuffer()))
            .digest('hex');
        assert.equal(
            report.servedIndexSHA256,
            createHash('sha256').update(index).digest('hex'),
            'Served index differs from the packaged index',
        );
    }
    const health = await (await fetch(origin + '/api/v1/health')).json();
    assert.equal(health.database, 'UP');
    if (packagedWeb && process.env.JIBRO_BOMBADIL) {
        report.active = { action: '배포 ZIP 공개 경로 속성 검사' };
        const before = personalState();
        const child = spawn(
            process.env.JIBRO_BOMBADIL,
            [
                'browser',
                'test',
                '--headless',
                '--no-sandbox',
                '--exit-on-violation',
                '--time-limit',
                '45s',
                '--output-path',
                path.join(evidence, 'public.trace'),
                origin + '/guide',
                path.join(root, 'scripts/bombadil/guide.ts'),
            ],
            {
                stdio: 'inherit',
                env: { ...process.env, CHROME: chromium.executablePath() },
            },
        );
        const [code] = await once(child, 'exit');
        assert.equal(code, 0, 'Bombadil public route properties');
        assert.deepEqual(personalState(), before);
        report.publicPropertiesPassed = true;
    }
    browser = await chromium.launch({
        channel:
            process.env.JIBRO_BROWSER_CHANNEL ||
            (process.platform === 'win32' ? 'msedge' : undefined),
    });
    for (const width of [360, 390]) {
        const context = await browser.newContext({
            viewport: { width, height: 844 },
            baseURL: origin,
            reducedMotion: 'reduce',
        });
        page = await context.newPage();
        page.setDefaultTimeout(15000);
        report.active = { width, action: '공개 화면 탐색' };
        const publicRoutes = await verifyPublicRoutes(
            page,
            id,
            width,
            personalState,
        );
        const journey = await verifyJourney(page, {
            id,
            width,
            evidence,
            personalState,
            step: (action) => {
                report.active = { width, action };
            },
        });
        report.journeys.push({ width, publicRoutes, ...journey });
        await context.close();
        page = undefined;
    }
    delete report.active;
    report.status = 'passed';
    console.log(
        'PASS: preparation persistence, account switch, archive, restore and deletion. ' +
            origin,
    );
} catch (error) {
    report.error = error.message.slice(0, 1000);
    if (page) {
        report.failedPath = new URL(page.url()).pathname;
        await page
            .screenshot({ path: path.join(evidence, 'failure.png') })
            .catch(() => {});
        console.error(
            'Failed page:',
            page.url(),
            (
                await page
                    .locator('body')
                    .innerText({ timeout: 2000 })
                    .catch(() => '')
            ).slice(-1800),
        );
    }
    throw error;
} finally {
    try {
        await browser?.close();
        await server?.close();
    } finally {
        if (
            backend?.pid &&
            backend.exitCode === null &&
            backend.signalCode === null
        ) {
            const exited = once(backend, 'exit');
            backend.kill();
            await exited;
        }
        log.end();
        if (created)
            sql(
                `SET client_min_messages=warning; DROP SCHEMA ${schema} CASCADE;`,
            );
        await writeFile(
            path.join(evidence, 'result.json'),
            JSON.stringify(report, null, 2),
        );
        console.log('Evidence:', evidence);
    }
}
