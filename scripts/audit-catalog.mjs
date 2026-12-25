#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:3174').origin;
const reportDir = resolve(process.env.AUDIT_OUTPUT || '/tmp/infinite-pc-audit');
const catalog = JSON.parse(await readFile(new URL('../src/catalog.json', import.meta.url)));
const selected = process.argv.slice(3);
const exhibits = catalog.filter(({ id }) => !selected.length || selected.includes(id));
const profileRun = process.env.AUDIT_PROFILE === '1';
const coldBoot = profileRun && process.env.AUDIT_COLD_BOOT === '1';
const bootLimit = Number(process.env.AUDIT_BOOT_TIMEOUT_MS || 235000);
const settleTime = Number(process.env.AUDIT_SETTLE_MS || 0);
const jobs = profileRun ? 1 : Number(process.env.AUDIT_JOBS || 4);
assert.ok(Number.isSafeInteger(jobs) && jobs > 0, 'AUDIT_JOBS must be a positive integer.');
assert.ok(Number.isSafeInteger(settleTime) && settleTime >= 0, 'AUDIT_SETTLE_MS must be zero or a positive integer.');
assert.ok(Number.isSafeInteger(bootLimit) && bootLimit > 0, 'AUDIT_BOOT_TIMEOUT_MS must be a positive integer.');
assert.ok(selected.every(id => catalog.some(exhibit => exhibit.id === id)), 'Unknown exhibit in selection.');
const expected = {
    'pcdos-100': /A[>:]|PC DOS.*1\.0/i,
    'pcdos-200': /A[>:]|(?:Computer|PC) DOS.*2\.0/i,
    'msdos-4-beta': /A[>:]|MS-DOS.*4[.,]0/i,
    gem: /GEM Desktop|Desk.*File.*View|Trash.*Floppy|used in [0-9]+ item/i,
    'win-101': /D[O0]S.*Executive|Special.*View|CLIPB(?:OARD|RD)|WRITE\s*\.EXE|WINOLDAP/i,
    'win-203': /D[O0]S.*Executive|Special.*View|CLIPB(?:OARD|RD)|WRITE\s*\.EXE|WINOLDAP/i,
    'msdos-330': /C:\\>/i,
    'os2-debugger': /Start a Program|Program Select|Command Prompt|[Cc]o[mn]{2}and\s*\.co[mn]/i,
    'win-30': /Program Manager|Main.*Accessories/i,
    'os2-13': /Desktop Manager|Command Prompt|OS.2 System/i,
    'win-31': /Program Manager|Main.*Accessories/i,
    geos: /GeoManager|GeoWorks|Welcome to Ensemble/i,
    '386bsd-10': /login:/i,
    'winnt-31': /Logon|C[tT][rl][li]?.{0,5}Alt.{0,5}Del|User Name/i,
    'msdos-622': /C:\\>/i,
    'chicago-58s': /Recycle Bin|My Computer|Chicago.*Desktop|Explorer/i,
    'os2-warp3': /Workplace|[O0][S5][./]2 *System|OS.2 Command|Connections|W[iI]N.os.2 Groups|Mul[ti]+media.*Templ/i,
    win95: /Network Password|Recycle Bin|My Computer/i,
    'os2-warp4': /Workplace|OS.2 Command|Connections|easiest way to a connected world/i,
    'winnt-40': /Logon|C[tT][rl][li]?.{0,5}Alt.{0,5}Del/i,
    'redhat-42': /login:|Login name|Welcome to.*Linux|Password/i,
    'solaris-26': /console login:|Welcome to Solaris|Solaris Login/i,
    'mandrake-61': /K Desktop Environment|Login.*Passwor/i,
    win98se: /Recycle Bin|My Computer|Network Password/i,
    winme: /Recycle Bin|My Computer|My Documents/i,
    win2000: /Log On|Logon|C[tT][rl][li]?.{0,5}Alt.{0,5}Del|My Documents|[MZ]y Computer|Welcome to Windows 2000 on/i,
    'freebsd-351': /login:/i,
};
const dosGuides = new Set(['pcdos-100', 'pcdos-200', 'msdos-4-beta', 'msdos-330', 'msdos-622']);
const dosFloppies = new Set(['pcdos-100', 'pcdos-200', 'msdos-4-beta']);
const nt = new Set(['winnt-31', 'winnt-40', 'win2000']);
const shells = {
    '386bsd-10': ['visitor', ''],
    'freebsd-351': ['root', ''],
    'solaris-26': ['root', ''],
};
const graphical = {
    'redhat-42': ['root', 'infinitepc', /Control Panel|FVWM|Main|xterm/i],
    'mandrake-61': ['visitor', 'infinitepc', /Trash|Home Directory|KDE Control Center|MandrakeSoft|[Ll][oa]cation:.*home.*visitor|Desktop.*tm[pq]/i],
};
const forbidden = /Active Desktop Recovery|Add New Hardware Wizard|Microsoft ScanDisk|not properly shut down|Checking disks for errors|Improper shutdown detected|CMOS.*checksum error|Keyboard error|SYS1201|Invalid system disk|Setup is starting Windows/i;

await mkdir(reportDir, { recursive: true });
const testMedia = await mkdtemp(join(tmpdir(), 'infinite-pc-audit-media-'));
const floppy160 = join(testMedia, '160.img');
const floppy360 = join(testMedia, '360.img');
const floppy1440 = join(testMedia, '1440.img');
const iso = join(testMedia, 'audit.iso');
await mkdir(join(testMedia, 'disc'));
await writeFile(join(testMedia, 'disc', 'AUDIT.TXT'), 'Infinite PC audit media\r\n');
await Promise.all([
    run('mkfs.fat', ['-C', floppy160, '160']),
    run('mkfs.fat', ['-C', floppy360, '360']),
    run('mkfs.fat', ['-C', floppy1440, '1440']),
    run('xorriso', ['-as', 'mkisofs', '-o', iso, join(testMedia, 'disc')]),
]);
const [firstFloppy, earlyFloppy, standardFloppy, optical] = await Promise.all(
    [floppy160, floppy360, floppy1440, iso].map(path => readFile(path)),
);

async function keyboard(page, target, steps) {
    await target.focus();
    for (const step of steps) {
        if (Array.isArray(step)) await page.keyboard.type(step[0], { delay: 110 });
        else await page.keyboard.press(step, { delay: 120 });
        await page.waitForTimeout(400);
    }
}

async function screenText(target, pcem, image, zoom = false) {
    const canvas = pcem ? target.frameLocator('iframe').locator('#screen') : target.locator('canvas:not(.crt-scanline-raster)');
    if (!pcem && !await canvas.isVisible()) return target.locator(':scope > div').innerText();
    if (!await canvas.count()) return '';
    const png = await canvas.evaluate(element => element.toDataURL().split(',')[1]);
    if (!png) return '';
    await writeFile(image, Buffer.from(png, 'base64'));
    const env = { ...process.env, OMP_THREAD_LIMIT: '1' };
    const results = await Promise.all(['6', '11'].map(mode => run('tesseract', [image, 'stdout', '--psm', mode], { env })));
    if (zoom) {
        const earlyWindows = /\/win-3[01]\.png$/.test(image);
        const regions = earlyWindows ? [['northwest', '63%x52%+0+0']] : [['center', '54%x55%+0+0']];
        if (image.endsWith('/win2000.png')) regions.push(['west', '15%x100%+0+0']);
        for (const [gravity, geometry] of regions) {
            const crop = image.replace(/\.png$/, `-${gravity}.png`);
            await run('magick', [image, '-gravity', gravity, '-crop', geometry, '+repage', '-filter', 'point', '-resize', '165%', crop]);
            results.push(await run('tesseract', [crop, 'stdout', '--psm', earlyWindows ? '6' : '11'], { env }));
        }
        if (image.endsWith('/win95.png')) {
            // Isolate the desktop label and network prompt from the default wallpaper.
            const icon = image.replace(/\.png$/, '-desktop-label.png');
            await run('magick', [image, '-crop', '69x16+2+36', '+repage', '-filter', 'point', '-resize', '600%', icon]);
            results.push(await run('tesseract', [icon, 'stdout', '--psm', '7'], { env }));
            const prompt = image.replace(/\.png$/, '-network-prompt.png');
            await run('magick', [image, '-gravity', 'north', '-crop', '55%x27%+0+120', '+repage', '-filter', 'point', '-resize', '230%', prompt]);
            results.push(await run('tesseract', [prompt, 'stdout', '--psm', '6'], { env }));
        }
    }
    return results.map(result => result.stdout).join('\n');
}

async function waitScreen(page, target, pcem, image, match, limit) {
    const expires = Date.now() + limit;
    let last = '';
    let fatal;
    while (Date.now() < expires) {
        await page.waitForTimeout(2000);
        const text = (await screenText(target, pcem, image, /\/win(?:nt-\d+|-3[01]|95|2000)\.png$/.test(image))).replace(/\s+/g, ' ').trim();
        if (text) last = text;
        if (pcem && /ESC to skip memory test/i.test(text)) {
            await keyboard(page, target.frameLocator('iframe').locator('#screen'), ['Escape']);
        }
        const bad = text.match(forbidden);
        if (bad) fatal = bad[0];
        if (match.test(text) && !bad) {
            if (fatal) throw new Error(`Startup showed ${fatal} before reaching the guest.`);
            return text;
        }
    }
    throw new Error(`Guest did not reach ${match}. Last screen: ${last.slice(-500)}`);
}

async function mountAndEject(page, pcem, id, file, bytes) {
    const mounted = page.locator(`[data-mounted="${id}"]`);
    const drive = page.locator('.drive').filter({ has: mounted });
    if (!await drive.count()) return 'n/a';
    const replaceMedia = dialog => dialog.type() === 'confirm' && /^Eject.+and mount /i.test(dialog.message())
        ? dialog.accept() : dialog.dismiss();
    page.on('dialog', replaceMedia);
    try {
        await drive.locator('input[type="file"]').setInputFiles({
            name: file, mimeType: 'application/octet-stream', buffer: bytes,
        });
        await page.waitForFunction(([id, file]) =>
            document.querySelector(`[data-mounted="${id}"]`)?.textContent === file, [id, file]);
    } finally {
        page.off('dialog', replaceMedia);
    }
    await drive.locator(pcem ? '[data-eject]' : '[data-action="eject"]').evaluate(button => button.click());
    await page.waitForFunction(id =>
        document.querySelector(`[data-mounted="${id}"]`)?.textContent === 'Empty', id);
    return 'pass';
}

async function boot(browser, exhibit) {
    const context = await browser.newContext({ viewport: { width: 1360, height: 960 } });
    await context.addInitScript(() => localStorage.setItem('infinite-pc-machine-guide', '1'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const { id, year } = exhibit;
    const path = `/${year}/${id}`;
    const image = resolve(reportDir, id + '.png');
    const result = { id, boot: 'fail', signIn: 'n/a', floppy: 'not run', cd: 'not run', persistence: 'not run', errors };
    const diskTrace = profileRun && process.env.AUDIT_DISK_TRACE === '1';
    const metrics = {
        bootMode: coldBoot ? 'cold' : 'default',
        diskRanges: 0,
        diskRangeBytes: 0,
        diskRangeFailures: 0,
        diskRangeWaitMs: 0,
        startupAssets: [],
    };
    if (profileRun) {
        result.profile = metrics;
        if (diskTrace) metrics.diskReadTrace = Object.create(null);
        await page.addInitScript(() => {
            const channel = new BroadcastChannel('pcem-web.lan.v1');
            const traffic = { ethernetFrames: 0, dhcpAcknowledgements: 0 };
            channel.addEventListener('message', ({ data }) => {
                if (!(data instanceof Uint8Array) || data.length < 14) return;
                traffic.ethernetFrames++;
                // This browser LAN's server emits IPv4 with a fixed IPv4 header and DHCP type first.
                if (data[12] === 8 && data[13] === 0 && data[14] === 0x45 && data[23] === 17
                    && data[34] === 0 && data[35] === 67 && data[282] === 53 && data[283] === 1 && data[284] === 5) {
                    traffic.dhcpAcknowledgements++;
                }
            });
            window.addEventListener('pagehide', () => channel.close(), { once: true });
            window.infinitePcAuditTraffic = traffic;
        });
        if (coldBoot) await page.route('**/*.state.gz*', route => route.fulfill({ status: 404, body: '' }));
    }
    let started;
    let recording = false;
    page.on('response', response => {
        if (!recording) return;
        const path = new URL(response.url()).pathname;
        if (/\.(state|boot|pcem-boot)\.gz$/.test(path)) {
            metrics.startupAssets.push({ kind: path.endsWith('.state.gz') ? 'snapshot' : 'read-cache', status: response.status() });
        }
        if (!path.includes('/media/objects/') || !response.request().headers().range) return;
        if (response.status() !== 206) metrics.diskRangeFailures++;
        else {
            metrics.diskRanges++;
            metrics.diskRangeBytes += Number(response.headers()['content-length']) || 0;
            if (diskTrace) {
                const range = response.headers()['content-range']?.match(/^bytes (\d+)-(\d+)\//);
                if (range) {
                    const image = path.split('/').at(-1);
                    (metrics.diskReadTrace[image] ??= []).push([Number(range[1]), Number(range[2]) - Number(range[1]) + 1]);
                }
            }
            const { requestStart, responseStart } = response.request().timing();
            if (requestStart >= 0 && responseStart >= requestStart) {
                metrics.diskRangeWaitMs += Math.round(responseStart - requestStart);
            }
        }
    });
    let step = 'boot';
    try {
        await page.goto(origin + path);
        const target = page.locator('.guest-screen');
        recording = profileRun;
        started = performance.now();
        await page.getByRole('button', { name: 'Power on', exact: true }).click({ timeout: 30000 });
        await page.locator('.power.lit').waitFor({ timeout: 60000 });
        const pcem = await target.locator('iframe').count() > 0;
        const keys = pcem ? target.frameLocator('iframe').locator('#screen') : target;
        metrics.engine = pcem ? 'pcem' : 'v86';
        metrics.engineReadyMs = Math.round(performance.now() - started);

        if (dosFloppies.has(id)) {
            for (let attempt = 0; attempt < 3; attempt++) {
                await page.waitForTimeout(5000);
                const text = await screenText(target, pcem, image);
                if (/date|time/i.test(text)) await keyboard(page, keys, ['Enter']);
            }
        }
        const match = process.env.AUDIT_GUIDES && dosGuides.has(id)
            ? /Infinite PC.*Software library|Infinite PC.*[Mm]y Floppies/i
            : expected[id];
        const bootScreen = await waitScreen(page, target, pcem, image, match, bootLimit);
        result.screen = bootScreen.slice(0, 250);
        result.boot = 'pass';
        metrics.firstGuestScreenMs = Math.round(performance.now() - started);
        if (id === 'win2000' && /My Documents|[MZ]y Computer|Welcome to Windows 2000 on/i.test(bootScreen)) {
            result.signIn = 'automatic';
        } else if (nt.has(id)) {
            step = 'signIn';
            await page.locator('[data-monitor="keys"]').evaluate(button => button.click());
            await page.waitForTimeout(1500);
            await keyboard(page, keys, id === 'winnt-31' ? [['infinitepc'], 'Enter'] : ['Enter']);
            const desktopLimit = profileRun && id === 'winnt-40'
                ? Math.max(45000, Math.min(bootLimit, 120000))
                : 45000;
            await waitScreen(page, target, pcem, image, /Program Manager|My Computer|Recycle Bin|Welcome to Windows NT|Getting Started/i, desktopLimit);
            result.signIn = 'pass';
        } else if (shells[id]) {
            step = 'signIn';
            const [user] = shells[id];
            await keyboard(page, keys, [[user], 'Enter']);
            const screen = await screenText(target, pcem, image);
            if (/Password:/i.test(screen)) await keyboard(page, keys, ['Enter']);
            await waitScreen(page, target, pcem, image, /last login|Sun Microsystems|Welcome to FreeBSD|terminal type|ROOT LOGIN|386BSD Release 1.0 by William and Lynne/i, 50000);
            result.signIn = 'pass';
        } else if (graphical[id]) {
            step = 'signIn';
            const [user, password, desktop] = graphical[id];
            const consoleLogin = !await target.locator('canvas:not(.crt-scanline-raster)').isVisible();
            const keysForLogin = id === 'mandrake-61' && !consoleLogin
                ? ['Control+a', [user], 'Tab', 'Control+a', [password], 'Enter']
                : [[user], 'Enter', [password], 'Enter'];
            await keyboard(page, keys, keysForLogin);
            if (consoleLogin) await keyboard(page, keys, [['startx'], 'Enter']);
            if (id === 'mandrake-61') {
                const welcome = await waitScreen(page, target, pcem, image, /template files|new KDE version|Trash|Home Directory|KDE Control Center|MandrakeSoft|[Ll][oa]cation:.*home.*visitor|Desktop.*tm[pq]/i, 75000);
                if (/template files|new KDE version/i.test(welcome)) await keyboard(page, keys, ['Enter']);
            }
            await waitScreen(page, target, pcem, image, desktop, 65000);
            result.signIn = 'pass';
        } else if (['win95', 'win98se'].includes(id) && /Network Password/i.test(bootScreen)) {
            step = 'signIn';
            await keyboard(page, keys, ['Escape']);
            await waitScreen(page, target, pcem, image, /Recycle Bin|[MZ]y Computer|Neighborhood|My Briefcase/i, 40000);
            result.signIn = 'pass';
        }
        if (profileRun) {
            metrics.usableMs = Math.round(performance.now() - started);
            // Keep recording what the guest reads after its desktop appears.
            await page.waitForTimeout(settleTime);
            metrics.hardware = await page.locator('section[aria-label="Machine details"] .profile dl')
                .evaluate(element => Object.fromEntries([...element.querySelectorAll('div')].map(row =>
                    [row.querySelector('dt').textContent, row.querySelector('dd').textContent])));
            const raster = pcem ? keys : target.locator('canvas:not(.crt-scanline-raster)');
            metrics.raster = await raster.isVisible() ? await raster.evaluate(canvas => ({
                width: canvas.width,
                height: canvas.height,
            })) : { text: true };
            if (dosGuides.has(id)) metrics.quickStartVisible = /Software library|My Floppies/i.test(bootScreen);
            metrics.network = await page.evaluate(() => window.infinitePcAuditTraffic);
        }
        recording = false;
        step = 'floppy';
        const floppy = id === 'pcdos-100' ? firstFloppy : Number(year) < 1987 ? earlyFloppy : standardFloppy;
        result.floppy = await mountAndEject(page, pcem, 'fdb', 'AUDIT.IMG', floppy);

        step = 'cd';
        result.cd = await mountAndEject(page, pcem, 'cdrom', 'AUDIT.ISO', optical);

        step = 'persistence';
        if (await page.locator('[data-action="save-pcem"]').count()) {
            await page.locator('[data-action="save-pcem"]').evaluate(button => button.click());
            await page.getByText('Personal disk saved in this browser.').waitFor({ timeout: 45000 });
            result.persistence = 'disk save';
        } else if (await page.locator('#boot-options input[name="hda"]').count() && !['win-101'].includes(id)) {
            await page.locator('.crt-menu').evaluate(menu => { menu.open = true; });
            await page.getByRole('link', { name: 'Home', exact: true }).evaluate(link => link.click());
            await page.waitForURL(url => url.origin === origin && url.pathname === '/', { timeout: 60000 });
            await page.goto(origin + path);
            await page.getByText(/^Session resumed\./).waitFor({ timeout: 65000 });
            result.persistence = 'resumed';
        } else {
            result.persistence = 'floppy-only';
        }
        step = 'browser';
        assert.deepEqual(errors, []);
    } catch (error) {
        process.exitCode = 1;
        result[step] = 'fail';
        result.failure = error.message.split('\nCall log:')[0];
        result.playerStatus = await page.locator('[role=status]').first().textContent({ timeout: 2000 }).catch(() => undefined);
    } finally {
        if (profileRun) {
            metrics.elapsedMs = started === undefined ? null : Math.round(performance.now() - started);
            metrics.network ??= await page.evaluate(() => window.infinitePcAuditTraffic).catch(() => undefined);
        }
        await writeFile(resolve(reportDir, id + '.json'), JSON.stringify(result, null, 2) + '\n');
        console.log(JSON.stringify(result));
        await context.close();
    }
}

const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--mute-audio'],
});
try {
    const pending = [...exhibits];
    await Promise.all(Array.from({ length: Math.min(jobs, exhibits.length) }, async () => {
        while (pending.length) await boot(browser, pending.shift());
    }));
} finally {
    await browser.close();
    await rm(testMedia, { recursive: true, force: true });
}
