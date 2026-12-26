// Run against the Docker site mounted with the full media and runtime.
// ORIGIN=http://127.0.0.1:3200 CHROMIUM_PATH=/usr/bin/chromium node scripts/check-media-drawers.mjs
// Install playwright-core locally or set PLAYWRIGHT_CORE to its module path.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const base = process.env.ORIGIN || 'http://127.0.0.1:3200';
const checkExtensions = process.env.CHECK_LIBRARY_EXTENSIONS === '1';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const check = (page, selector, value) => page.waitForFunction(
    ({ selector, value }) => document.querySelector(selector)?.textContent === value, { selector, value });

async function boot(path) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.addInitScript(() => localStorage.setItem('infinite-pc-machine-guide', '1'));
    await page.goto(base + path);
    await page.getByRole('button', { name: 'Power on', exact: true }).click();
    await page.locator('.power.lit').waitFor({ timeout: 90000 });
    return page;
}

async function findSoftware(page, title) {
    const library = page.locator('#software');
    if (await library.getAttribute('open') === null) await library.locator(':scope > summary').click();
    await library.getByRole('searchbox', { name: 'Search software' }).fill(title);
    const card = library.locator('.media-card:not([hidden])').filter({ hasText: title }).first();
    if (await card.getAttribute('open') === null) await card.locator('summary').click();
    return card;
}

async function respondToSwap(page, accept, click, expected) {
    const dialog = page.waitForEvent('dialog');
    const clicked = click();
    const prompt = await dialog;
    assert.match(prompt.message(), expected);
    if (accept) await prompt.accept();
    else await prompt.dismiss();
    await clicked;
}

function bay(page, name) {
    return page.locator('#disk-drives .drive').filter({ has: page.locator(`[data-mounted="${name}"]`) });
}

async function eject(page, card, drive) {
    await card.getByRole('button', { name: 'Show in Disk drives' }).click();
    const slot = bay(page, drive);
    assert.equal(await slot.locator('[data-drive-art]').getAttribute('data-loaded'), 'true');
    const button = slot.getByRole('button', { name: 'Eject', exact: true });
    await button.click();
    await check(page, `[data-mounted="${drive}"]`, 'Empty');
    assert.equal(await button.isDisabled(), true);
    assert.equal(await slot.locator('[data-drive-art]').getAttribute('data-loaded'), 'false');
    assert.equal(await card.locator('.media-art.is-empty').count(), 0);
    assert.equal(await card.locator('[data-media-indicator]').getAttribute('hidden'), '');
}

try {
    const home = await browser.newPage();
    await home.goto(base + '/catalog');
    await home.getByRole('searchbox', { name: 'Search operating systems' }).fill('MS-DOS 3.30');
    const monitor = home.getByRole('link', { name: 'Open MS-DOS 3.30', exact: true });
    await monitor.waitFor();
    const exhibitCard = home.locator('.card').filter({ has: monitor });
    assert.equal(await exhibitCard.getByRole('link').count(), 1);
    assert.equal(await exhibitCard.locator('.card-bottom').count(), 0);
    await monitor.focus();
    await home.keyboard.press('Enter');
    await home.waitForURL('**/1987/msdos-330');
    await home.close();

    const dos = await boot('/1987/msdos-330');
    if (checkExtensions) {
        await dos.waitForFunction(() => /C:\\[^>\n]*>/i.test(document.querySelector('.guest-screen > div').innerText));
        await dos.locator('.guest-screen').focus();
        await dos.keyboard.type('set', { delay: 85 });
        await dos.keyboard.press('Enter');
        await dos.waitForFunction(() =>
            document.querySelector('.guest-screen > div').innerText.includes('A220 I5 D1 H5 P330 T6'));
        console.log('MS-DOS reported the emulated Sound Blaster settings');
    }
    const library = dos.locator('#software');
    const cd = await findSoftware(dos, 'Terminate 5.0');
    const cdLabel = dos.locator('[data-mounted=cdrom]');
    const bundled = await cdLabel.textContent();
    const mountCd = cd.getByRole('button', { name: 'Mount CD', exact: true });
    await respondToSwap(dos, false, () => mountCd.click(), /Eject.*CD-ROM.*Terminate/i);
    assert.equal(await cdLabel.textContent(), bundled);
    assert.equal(await cd.locator('.software-mount-status').textContent(), '');
    assert.equal(await dos.locator('[data-mount-notice]').isVisible(), false);
    await respondToSwap(dos, true, () => mountCd.click(), /Eject.*CD-ROM.*Terminate/i);
    await cd.locator('.media-art.is-empty').waitFor({ state: 'attached' });
    assert.match(await cd.locator('[data-media-indicator]').textContent(), /E:/);
    await mountCd.click(); // The same catalog disk is already in the bay.
    await eject(dos, cd, 'cdrom');

    const lotus = await findSoftware(dos, 'Lotus 1-2-3 Release 1A');
    const floppyDrive = lotus.locator('[data-software-drive]');
    await floppyDrive.selectOption('fdb');
    await lotus.getByRole('button', { name: 'Mount disk', exact: true }).click();
    const next = lotus.getByRole('button', { name: 'Mount next disk', exact: true });
    await next.waitFor();
    const floppyLabel = dos.locator('[data-mounted=fdb]');
    const firstDisk = await floppyLabel.textContent();
    const wordstar = await findSoftware(dos, 'WordStar 3.30');
    await wordstar.locator('[data-software-drive]').selectOption('fdb');
    const mountWordStar = wordstar.getByRole('button', { name: 'Mount disk', exact: true });
    await respondToSwap(dos, false, () => mountWordStar.click(), /Eject.*Lotus.*B:.*WordStar/i);
    assert.equal(await floppyLabel.textContent(), firstDisk);
    await findSoftware(dos, 'Lotus 1-2-3 Release 1A');
    await floppyDrive.selectOption('fda');
    await next.click(); // A multi-volume installer keeps using the original bay.
    await dos.waitForFunction(first => document.querySelector('[data-mounted=fdb]').textContent !== first, firstDisk);
    await lotus.locator('.media-art.is-empty').waitFor({ state: 'attached' });
    await findSoftware(dos, 'WordStar 3.30');
    await respondToSwap(dos, true, () => mountWordStar.click(), /Eject.*Lotus.*B:.*WordStar/i);
    await wordstar.locator('.media-art.is-empty').waitFor({ state: 'attached' });
    assert.equal(await lotus.locator('.media-art.is-empty').count(), 0);
    await eject(dos, wordstar, 'fdb');

    const diskDrives = dos.locator('#disk-drives');
    const local = diskDrives.locator('[data-mount=fdb]');
    const localDisk = name => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(360 * 1024) });
    await local.setInputFiles(localDisk('local.img'));
    await check(dos, '[data-mounted=fdb]', 'local.img');
    await respondToSwap(dos, false, () => local.setInputFiles(localDisk('replacement.img')), /Eject.*local.*B:.*replacement/i);
    assert.equal(await floppyLabel.textContent(), 'local.img');
    const personal = dos.locator('#my-floppies');
    await personal.locator(':scope > summary').click();
    await personal.locator('.floppy-empty').waitFor();
    assert.equal(await personal.locator('.floppy-empty').textContent(), 'No saved floppies yet.');
    await personal.getByRole('textbox', { name: 'Disk name' }).fill('Personal disk');
    await personal.getByRole('combobox', { name: 'Capacity' }).selectOption('360');
    await personal.getByRole('button', { name: 'Create floppy', exact: true }).click();
    const personalDisk = personal.locator('[data-floppy-id]').filter({ hasText: 'Personal disk' });
    await personalDisk.locator('summary').waitFor();
    assert.equal(await personalDisk.locator('.media-full use').getAttribute('href'), '/assets/media-drawer.svg#floppy-525');
    await personal.getByRole('textbox', { name: 'Disk name' }).fill('High density');
    await personal.getByRole('combobox', { name: 'Capacity' }).selectOption('1440');
    await personal.getByRole('button', { name: 'Create floppy', exact: true }).click();
    const highDensity = personal.locator('[data-floppy-id]').filter({ hasText: 'High density' });
    await highDensity.locator('summary').waitFor();
    assert.equal(await highDensity.locator('.media-full use').getAttribute('href'), '/assets/media-drawer.svg#floppy-35');
    assert.equal(await personalDisk.getAttribute('open'), null);
    await personalDisk.locator('summary').click();
    const mountSaved = personal.getByRole('button', { name: 'Mount in B:', exact: true });
    await respondToSwap(dos, false, () => mountSaved.click(), /Eject.*local.*B:.*Personal disk/i);
    assert.equal(await floppyLabel.textContent(), 'local.img');
    await respondToSwap(dos, true, () => mountSaved.click(), /Eject.*local.*B:.*Personal disk/i);
    await check(dos, '[data-mounted=fdb]', 'Personal disk');
    await personalDisk.locator('.media-art.is-empty').waitFor({ state: 'attached' });
    assert.equal(await personalDisk.locator('[data-media-indicator]').textContent(), 'Mounted in B:');
    assert.equal(await personalDisk.getByRole('button', { name: 'Delete', exact: true }).isDisabled(), true);
    const renameDialog = dos.waitForEvent('dialog');
    const renameClicked = personalDisk.getByRole('button', { name: 'Rename', exact: true }).click();
    await (await renameDialog).accept('Reports <2026>');
    await renameClicked;
    await check(dos, '[data-mounted=fdb]', 'Reports <2026>');
    await personal.getByRole('button', { name: 'Save & eject', exact: true }).click();
    await check(dos, '[data-mounted=fdb]', 'Empty');
    assert.equal(await bay(dos, 'fdb').locator('[data-action=eject]').isDisabled(), true);
    const renamed = personal.locator('[data-floppy-id]').filter({ hasText: 'Reports <2026>' });
    await renamed.getByRole('button', { name: 'Download', exact: true }).waitFor();
    await renamed.locator('.media-art.is-empty').waitFor({ state: 'detached' });
    if (process.env.SCREENSHOT_DIR) {
        await personal.locator('.drawer-content').screenshot({ path: `${process.env.SCREENSHOT_DIR}/my-floppies-rack.png`, animations: 'disabled' });
    }
    await respondToSwap(dos, true, () => renamed.getByRole('button', { name: 'Delete', exact: true }).click(), /Delete.*Reports/i);
    await renamed.waitFor({ state: 'detached' });

    await library.locator(':scope > summary').click();
    const search = library.getByRole('searchbox');
    await search.fill('no-such-release');
    assert.equal(await library.locator('.media-card:visible').count(), 0);
    assert.equal(await library.locator('[data-software-empty]').textContent(), 'No software matches your search.');
    await search.clear();
    const categories = library.getByRole('group', { name: 'Category' });
    const games = categories.getByRole('button', { name: /^Games/ });
    if (await games.count()) {
        await games.click();
        assert.equal(await wordstar.isVisible(), false);
        await categories.getByRole('button', { name: /^Productivity/ }).click();
        assert.equal(await wordstar.isVisible(), true);
        await categories.getByRole('button', { name: /^All/ }).click();
    }
    await dos.setViewportSize({ width: 375, height: 740 });
    await search.fill('WordStar');
    await wordstar.locator('summary').focus();
    await dos.keyboard.press('Enter');
    assert.notEqual(await wordstar.getAttribute('open'), null);
    assert(await dos.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.SCREENSHOT_DIR) {
        await dos.screenshot({ path: `${process.env.SCREENSHOT_DIR}/media-drawer-mobile.png`, animations: 'disabled' });
    }
    await dos.close();
    console.log('v86 verified catalog, local and saved media swaps, disk sequencing, eject, search and mobile controls');

    const pcem = await boot('/1996/os2-warp4');
    const netscape = await findSoftware(pcem, 'Netscape');
    const mountNetscape = netscape.getByRole('button', { name: 'Mount CD', exact: true });
    const name = await pcem.locator('[data-mounted=cdrom]').textContent();
    if (name === 'Empty') await mountNetscape.click();
    else await respondToSwap(pcem, true, () => mountNetscape.click(), /Eject.*Netscape/i);
    await netscape.locator('.media-art.is-empty').waitFor({ state: 'attached' });
    await eject(pcem, netscape, 'cdrom');
    const pcemPersonal = pcem.locator('#my-floppies');
    await pcemPersonal.locator(':scope > summary').click();
    await pcemPersonal.getByRole('textbox', { name: 'Disk name' }).fill('PCem personal disk');
    await pcemPersonal.getByRole('button', { name: 'Create floppy', exact: true }).click();
    const pcemDisk = pcemPersonal.locator('[data-floppy-id]').filter({ hasText: 'PCem personal disk' });
    await pcemDisk.getByRole('button', { name: 'Mount in A:', exact: true }).click();
    await pcemDisk.locator('.media-art.is-empty').waitFor({ state: 'attached' });
    assert.equal(await pcemDisk.locator('[data-media-indicator]').textContent(), 'Mounted in A:');
    await pcemDisk.getByRole('button', { name: 'Save & eject', exact: true }).click();
    await check(pcem, '[data-mounted=fda]', 'Empty');
    await pcemDisk.locator('.media-art.is-empty').waitFor({ state: 'detached' });
    await pcem.close();
    console.log('PCem verified catalog CD and saved floppy mount and eject');

    if (checkExtensions) {
        const windows = await boot('/1992/win-31');
        const pageMaker = await findSoftware(windows, 'Aldus PageMaker');
        const mountFloppy = pageMaker.getByRole('button', { name: 'Mount disk', exact: true });
        const floppy = windows.locator('[data-mounted=fda]');
        if (await floppy.textContent() === 'Empty') await mountFloppy.click();
        else await respondToSwap(windows, true, () => mountFloppy.click(), /Eject.*PageMaker/i);
        await pageMaker.locator('.media-art.is-empty').waitFor({ state: 'attached' });
        await pageMaker.getByRole('button', { name: 'Mount next disk', exact: true }).click();
        await windows.waitForFunction(() => /PageMaker.*Disk 2/.test(document.querySelector('[data-mounted=fda]').textContent));
        await eject(windows, pageMaker, 'fda');

        const visualBasic = await findSoftware(windows, 'Visual Basic 3.0');
        const mountCd = visualBasic.getByRole('button', { name: 'Mount CD', exact: true });
        if (await windows.locator('[data-mounted=cdrom]').textContent() === 'Empty') await mountCd.click();
        else await respondToSwap(windows, true, () => mountCd.click(), /Eject.*Visual Basic/i);
        await visualBasic.locator('.media-art.is-empty').waitFor({ state: 'attached' });
        await visualBasic.getByRole('button', { name: 'Show in Disk drives' }).click();
        assert.match(await windows.locator('[data-mounted=cdrom]').textContent(), /Visual Basic 3.0/);
        await windows.close();
        console.log('Windows 3.1 verified PageMaker disk sequencing and the Visual Basic CD mount');
    }
} finally {
    await browser.close();
}
