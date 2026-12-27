// Pastes into real guests with the browser's own clipboard and checks what arrived.
// Run against a site mounted with the full media and runtime. Name exhibits to check only those.
// ORIGIN=http://127.0.0.1:3200 CHROMIUM_PATH=/usr/bin/chromium node scripts/check-clipboard.mjs msdos-622 win98se
// Install playwright-core locally or set PLAYWRIGHT_CORE to its module path. CHECK_OUTPUT saves screenshots.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const origin = process.env.ORIGIN || 'http://127.0.0.1:3200';
const years = new Map(JSON.parse(readFileSync(new URL('../src/catalog.json', import.meta.url), 'utf8'))
    .map(exhibit => [exhibit.id, exhibit.year]));

const SYMBOLS = 'aZ09 `~!@#$%^&*()-_=+[]{}\\|;:\'",.<>/?';
const seconds = count => count * 1000;

// Each scenario waits for the guest, opens a place to type, and names what should arrive.
const prompt = (ready, text = SYMBOLS, expected = text) => ({ ready, text, expected });
const runNotepad = { keys: ['Alt+f', 'r'], type: 'notepad\n' };
const startNotepad = { keys: ['Control+Escape', 'r'], type: 'notepad\n' };
const windowsText = 'Clip: São café “ok” ';
const editor = (boot, open, options) => ({ boot: seconds(boot), open, text: windowsText + SYMBOLS, ...options });
const os2Text = { text: `Clip: São café ${SYMBOLS}`, expected: `Clip: Sao caf\x82 ${SYMBOLS}` };
const plainText = { text: `Clip: São café ${SYMBOLS}`, expected: `Clip: Sao cafe ${SYMBOLS}` };

const SCENARIOS = {
    'pcdos-100': prompt(/A>\s*$/, `${SYMBOLS}é`),
    'pcdos-200': { ...prompt(/A>\s*$/, `${SYMBOLS}é░`), lines: 'con' },
    'msdos-4-beta': prompt(/A>\s*$/),
    // This one counts its memory for two minutes, then shows a menu.
    'os2-debugger': { ...prompt(/(>|\])\s*$/), menu: /Start a Program/ },
    'msdos-330': prompt(/C:\\>\s*$/, `São café ░ ${SYMBOLS}`, `Sao café ░ ${SYMBOLS}`),
    'msdos-622': { ...prompt(/C:\\>\s*$/, `“São” café — ░ ${SYMBOLS}`, `"Sao" café - ░ ${SYMBOLS}`), lines: 'con' },
    // Unix terminals of this era treat #, @, and \ as editing keys.
    '386bsd-10': prompt(/login: *$/, 'Visitor-0 café', 'Visitor-0 cafe'),
    'freebsd-351': prompt(/login: *$/, 'Visitor-0 café', 'Visitor-0 cafe'),
    'solaris-26': prompt(/login: *$/, 'Visitor-0 café', 'Visitor-0 cafe'),
    'win-101': editor(20, runNotepad),
    'win-203': editor(20, runNotepad),
    'win-30': editor(20, runNotepad),
    'win-31': editor(20, runNotepad),
    'winnt-31': editor(30, runNotepad, { signIn: 'infinitepc\n' }),
    win95: editor(25, startNotepad, { dismiss: 'Escape' }),
    'winnt-40': editor(30, startNotepad, { signIn: '\n' }),
    win98se: editor(28, startNotepad),
    winme: editor(75, startNotepad),
    win2000: editor(25, startNotepad),
    'chicago-58s': editor(40, { keys: ['r', 'r', 'Enter'] }, { desktop: true }),
    // The old system editor of OS/2, in code page 437, where é is 82h.
    'os2-13': editor(38, { keys: [...Array(5).fill('ArrowDown'), 'Enter'] }, os2Text),
    'os2-warp3': editor(42, { keys: ['r', 'Enter'] }, { ...os2Text, desktop: true }),
    'os2-warp4': editor(80, { keys: ['Alt+F4'], type: 'e\n' }, os2Text),
    // The dialogs of this GEM desktop ignore typed letters, so check the DOS prompt behind it.
    gem: { ...prompt(/C:\\>\s*$/, `São café ${SYMBOLS}`, `Sao cafe ${SYMBOLS}`), boot: seconds(18), quit: 'Control+q' },
    geos: editor(18, { keys: ['t', 'Enter', 'Enter'] }, plainText),
    'mandrake-61': editor(45, { keys: [] }, plainText),
    'redhat-42': editor(60, { keys: [] }, { text: 'Clip: São café !@#$%', expected: 'Clip: Sao cafe !@#$%' }),
};

// Three ways to ask for a paste. "desktop" is the Ctrl+V that Omarchy sends for Super+V, without a Ctrl key press.
const SHORTCUTS = ['Control+Shift+KeyV', 'Meta+KeyV', 'desktop'];

async function until(action, limit, message) {
    const deadline = Date.now() + limit;
    for (;;) {
        const result = await action();
        if (result) return result;
        if (Date.now() > deadline) throw new Error(typeof message === 'function' ? message() : message);
        await new Promise(resolve => setTimeout(resolve, 250));
    }
}

async function check(id, shortcut) {
    const scenario = SCENARIOS[id];
    const expected = scenario.expected ?? scenario.text;
    // Each browser process has a clipboard of its own.
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--mute-audio'] });
    const page = await (await browser.newContext({ viewport: { width: 1100, height: 850 } })).newPage();
    try {
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
        await page.addInitScript(() => {
            localStorage.setItem('infinite-pc-machine-guide', '1');
            // Keep the emulator's memory, to look for pasted text in the guest's RAM.
            const { instantiate } = WebAssembly;
            WebAssembly.instantiate = async (...args) => {
                const result = await instantiate(...args);
                const { memory } = (result.instance ?? result).exports;
                if (memory) window.guestMemory = memory;
                return result;
            };
        });
        await page.goto(`${origin}/${years.get(id)}/${id}`);
        await page.getByRole('button', { name: 'Power on', exact: true }).click();
        await page.locator('.power.lit').waitFor({ timeout: 90_000 });
        const status = page.locator('[role=status]').first();
        const screen = page.locator('.guest-screen');
        const cdp = await page.context().newCDPSession(page);

        async function shortcutKeys(keys, letter) {
            if (keys !== 'desktop') {
                await page.keyboard.press(keys.replace('KeyV', `Key${letter}`));
                return;
            }
            for (const type of ['rawKeyDown', 'keyUp']) {
                await cdp.send('Input.dispatchKeyEvent', { type, modifiers: 2, code: `Key${letter}`,
                    key: letter.toLowerCase(), windowsVirtualKeyCode: letter.charCodeAt(0) });
            }
        }
        async function paste(text, keys = shortcut) {
            await page.evaluate(value => navigator.clipboard.writeText(value), text);
            await status.evaluate(element => { element.textContent = ''; });
            await shortcutKeys(keys, 'V');
            await until(async () => /^Pasted/.test(await status.textContent()), 60_000, 'The paste did not finish');
        }
        async function copyScreen() {
            await status.evaluate(element => { element.textContent = ''; });
            await shortcutKeys(shortcut, 'C');
            const message = await until(() => status.textContent(), 5000, 'Nothing was copied');
            if (!message.startsWith('Screen text')) return '';
            return page.evaluate(() => navigator.clipboard.readText());
        }
        async function press(key) {
            await page.keyboard.press(key, { delay: 80 });
            await page.waitForTimeout(700);
        }
        async function inGuestMemory(text) {
            // Windows NT programs may keep their text in either form.
            return await hasBytes([...Buffer.from(text, 'latin1')]) || hasBytes([...Buffer.from(text, 'utf16le')]);
        }
        async function hasBytes(bytes) {
            for (const frame of page.frames()) {
                const found = await frame.evaluate(wanted => {
                    const source = window.__pcem ? window.__pcem.emu.Module.HEAPU8
                        : window.guestMemory && new Uint8Array(window.guestMemory.buffer);
                    if (!source) return false;
                    for (let at = source.indexOf(wanted[0]); at >= 0; at = source.indexOf(wanted[0], at + 1)) {
                        if (wanted.every((byte, index) => source[at + index] === byte)) return true;
                    }
                    return false;
                }, bytes);
                if (found) return true;
            }
            return false;
        }

        if (scenario.ready) {
            await screen.click();
            if (scenario.quit) {
                await page.waitForTimeout(scenario.boot);
                await press(scenario.quit);
            }
            if (scenario.menu) {
                await until(async () => scenario.menu.test(await copyScreen()), 280_000, 'No menu');
                await press('Enter');
            }
            // At 40 columns a prompt line wraps, so compare the text without line breaks.
            const flat = text => text.replaceAll('\n', '');
            await until(async () => scenario.ready.test(await copyScreen()), 240_000, 'No prompt');
            let screenText = '';
            await paste(scenario.text);
            await until(async () => flat(screenText = await copyScreen()).endsWith(expected), 10_000,
                () => `Expected ${JSON.stringify(expected)} at the end of ${JSON.stringify(screenText.slice(-200))}`);
            if (scenario.lines) {
                // Many lines fill the 15-key BIOS buffer unless the paste waits for DOS.
                await press('Escape');
                const lines = Array.from({ length: 30 }, (_, index) => `Line ${index + 10} The quick brown fox jumps over it`);
                await paste(`copy con nul\n${lines.join('\n')}`);
                await until(async () => flat(screenText = await copyScreen()).endsWith(flat(lines.slice(-20).join(''))), 10_000,
                    () => `Lines were lost: ${JSON.stringify(screenText)}`);
            }
        } else {
            await page.waitForTimeout(scenario.boot);
            await screen.click();
            await page.waitForTimeout(500);
            if (scenario.dismiss) {
                await press(scenario.dismiss);
                await page.waitForTimeout(8000);
            }
            if (scenario.signIn) {
                await page.evaluate(() => document.exitPointerLock());
                await page.locator('[data-monitor=keys]').evaluate(button => button.click());
                await page.waitForTimeout(3000);
                await screen.click();
                await paste(scenario.signIn);
                await page.waitForTimeout(12_000);
            }
            // The first click only captures the mouse.
            if (scenario.desktop) {
                await page.mouse.down();
                await page.waitForTimeout(100);
                await page.mouse.up();
                await page.waitForTimeout(700);
            }
            for (const key of scenario.open.keys) await press(key);
            if (scenario.open.type) await paste(scenario.open.type);
            await page.waitForTimeout(6000);
            await paste(scenario.text);
            // Windows versions store curly quotes differently, so check the text around them.
            for (const part of expected.split(/[“”]/)) {
                await until(() => inGuestMemory(part), 10_000, () => `${JSON.stringify(part)} is not in the guest`);
            }
        }
        console.log(`ok   ${id} (${shortcut})`);
    } catch (error) {
        process.exitCode = 1;
        console.log(`FAIL ${id} (${shortcut}): ${error.message.split('\n')[0]}`);
    } finally {
        if (process.env.CHECK_OUTPUT) await page.screenshot({ path: `${process.env.CHECK_OUTPUT}/${id}.png` }).catch(() => {});
        await browser.close();
    }
}

const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCENARIOS);
for (const id of ids) assert.ok(SCENARIOS[id], `No clipboard check for ${id}`);
const queue = ids.map((id, index) => [id, SHORTCUTS[(index + Number(process.env.SHORTCUT || 0)) % SHORTCUTS.length]]);
const workers = Array.from({ length: Number(process.env.CONCURRENCY) || 4 }, async () => {
    while (queue.length) await check(...queue.shift());
});
await Promise.all(workers);
