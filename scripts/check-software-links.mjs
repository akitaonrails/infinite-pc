// Opens shared software links in a browser and checks that the PC starts and its system sees the disk.
// Run against a site mounted with the full media and runtime. Name exhibits to check only those.
// ORIGIN=http://127.0.0.1:3200 CHROMIUM_PATH=/usr/bin/chromium node scripts/check-software-links.mjs msdos-622 win98se
// Install playwright-core locally or set PLAYWRIGHT_CORE to its module path. CHECK_OUTPUT saves screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const origin = process.env.ORIGIN || 'http://127.0.0.1:3200';
const output = process.env.CHECK_OUTPUT;

// `settle` is how long, in seconds, the guest takes to reach its desktop for the screenshot.
const LINKS = {
    'pcdos-200': { path: '/1983/pcdos-200?software=game/styx', drive: 'fdb' },
    'msdos-330': { path: '/1987/msdos-330?software=game/tetris', drive: 'fda', settle: 8 },
    'msdos-622': { path: '/1994/msdos-622?software=game/dune-2', drive: 'cdrom', settle: 12 },
    'win-101': { path: '/1985/win-101?software=in-a-vision/123', drive: 'fdb', settle: 12 },
    'win-203': { path: '/1987/win-203?software=microsoft-excel/2x', drive: 'fda', settle: 12 },
    win95: { path: '/1995/win95?software=microsoft-office/97', drive: 'cdrom', settle: 30 },
    win98se: { path: '/1999/win98se?software=game/starcraft', drive: 'cdrom', settle: 35 },
    winme: { path: '/2000/winme?software=game/starcraft', drive: 'cdrom', settle: 45 },
    win2000: { path: '/2000/win2000?software=game/simcity-3000', drive: 'cdrom', settle: 20 },
    'os2-warp3': { path: '/1994/os2-warp3?software=game/os2-entertainment', drive: 'fda', settle: 45 },
    'os2-warp4': { path: '/1996/os2-warp4?software=game/sc2k-os2', drive: 'cdrom', settle: 60 },
};

async function check(browser, id) {
    const { path, drive, settle = 5 } = LINKS[id];
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const problems = [];
    page.on('dialog', dialog => {
        problems.push(`Asked: ${dialog.message()}`);
        dialog.dismiss().catch(() => {});
    });
    page.on('pageerror', error => problems.push(error.message));
    await page.addInitScript(() => localStorage.setItem('infinite-pc-machine-guide', '1'));
    await page.goto(origin + path);
    const card = page.locator('#software .media-card[open]');
    await card.waitFor({ state: 'attached', timeout: 30000 });
    const title = await card.locator('.media-label').textContent();
    assert.match(await page.locator('.linked-software').textContent(), new RegExp(`^${RegExp.escape(title)}: `));
    // Nothing is clicked: the link alone has to power the PC on.
    await page.locator('.power.lit').waitFor({ timeout: 90000 });
    const disk = await card.locator('[data-software-image] option:checked').textContent();
    await page.waitForFunction(({ drive, disk }) => document.querySelector(`[data-mounted="${drive}"]`)?.textContent === disk,
        { drive, disk }, { timeout: 130000 });
    await page.waitForTimeout(settle * 1000);
    if (output) await page.screenshot({ path: `${output}/${id}.png` });
    assert.equal(await page.locator(`[data-mounted="${drive}"]`).textContent(), disk);
    assert.deepEqual(problems, []);
    await page.close({ runBeforeUnload: false });
    return `${disk} in ${drive}`;
}

const names = process.argv.slice(2);
for (const name of names) assert(LINKS[name], `No link to check for ${name}.`);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
let failed = false;
const queue = names.length ? names : Object.keys(LINKS);
// Two PCs at a time keep the check short without starving either of them.
await Promise.all([1, 2].map(async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
        try {
            console.log(`${id}: ${await check(browser, id)}`);
        } catch (error) {
            failed = true;
            console.error(`${id}: ${error.message}`);
        }
    }
}));
await browser.close();
process.exitCode = failed ? 1 : 0;
