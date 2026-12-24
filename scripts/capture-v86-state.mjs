#!/usr/bin/env node
// Capture a verified guest desktop, sign-in screen, or startup disk trace on loopback.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, createWriteStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const base = process.argv[2];
const output = process.argv[3];
const id = process.argv[4] || 'win98se';
const index = process.argv[5] || 'index-win98-clean-v1.json';
const trace = output?.endsWith('.json');
const flags = process.argv.slice(6);
const traceSignIn = flags.includes('--sign-in');
const traceDesktop = flags.includes('--desktop');
const diskHash = flags.find(flag => flag.startsWith('--disk='))?.split('=')[1];
if (!base || !output || existsSync(output)) {
    throw new Error('Pass a prepared media root and a new output .gz or .json path.');
}
const exhibit = JSON.parse(readFileSync('src/catalog.json')).find(item => item.id === id);
const master = JSON.parse(readFileSync(join(base, 'media', index)))[id]?.find(item =>
    item.drive === 'hda' && (!diskHash || item.sha256 === diskHash));
const desktop = /[FR]ecycle Bin|[MH]y Documents|My Computer/i;
const ready = {
    gem: /GEM Desktop|Desk.*File.*View|Trash.*Floppy|used in [0-9]+ item/i,
    'win-203': /MS.DOS Executive/i,
    'win-30': /Program Manager/i,
    'win-31': /Program Manager/i,
    'winnt-31': /Logon Information|Alt.{0,5}Del to log|Ctrl.{0,6}Alt.{0,6}Del/i,
    'winnt-40': /Logon Information|Log On|Ctrl.{0,6}Alt.{0,6}Del/i,
    win95: /Network Password|Recycle Bin|My Computer/i,
    win98se: desktop,
    winme: desktop,
    win2000: /Log On|Logon Information|Ctrl.{0,6}Alt.{0,6}Del|My Documents|Recycle Bin/i,
    'redhat-42': /login:|Login name/i,
    'mandrake-61': /K Desktop Environment|Login.*Password/is,
    'freebsd-351': /login:/i,
    'netbsd-401': /login:/i,
    freedos: /C:\\>/i,
}[id];
const traceConsole = ['redhat-42', 'mandrake-61', 'freebsd-351', 'netbsd-401', 'freedos'].includes(id);
const promptCrop = { 'winnt-31': '54%x29%+0+100', win95: '55%x27%+0+160' }[id];
if (exhibit?.engine !== 'v86' || !master || !ready) throw new Error(`No supported installed disk for ${id}.`);
if (traceConsole && !trace) throw new Error(`Pass a JSON output path for ${id}.`);
if (traceSignIn && (!trace || id !== 'winnt-31' || !master.startupState)) {
    throw new Error('The sign-in trace requires a Windows NT 3.1 startup snapshot and a JSON output path.');
}
if (traceDesktop && (!trace || id !== 'win95')) throw new Error('Desktop tracing requires Windows 95 and a JSON output path.');

function recognize(image, mode) {
    return spawnSync('tesseract', ['stdin', 'stdout', '--psm', mode], {
        input: image, encoding: 'utf8', env: { ...process.env, OMP_THREAD_LIMIT: '1' },
    }).stdout || '';
}
const mapping = new Map([
    ['/libv86.mjs', ['node_modules/v86/build/libv86.mjs', 'text/javascript']],
    ['/v86.wasm', ['node_modules/v86/build/v86.wasm', 'application/wasm']],
    ['/network.js', ['src/network.js', 'text/javascript']],
    ['/dhcp.js', ['src/dhcp.js', 'text/javascript']],
    ['/frogfind-lan.js', ['src/frogfind-lan.js', 'text/javascript']],
    ['/vendor/v86/fake-network.js', ['src/vendor/v86/fake-network.js', 'text/javascript']],
    ['/runtime/seabios.bin', [join(base, 'runtime/seabios.bin'), 'application/octet-stream']],
    ['/runtime/vgabios.bin', [join(base, 'runtime/vgabios.bin'), 'application/octet-stream']],
    [master.url, [join(base, master.url), 'application/octet-stream']],
]);
if (traceSignIn) mapping.set(master.startupState, [join(base, master.startupState), 'application/octet-stream']);
const html = `<div id="crt"><div style="white-space:pre;font:14px monospace;line-height:14px"></div><canvas hidden></canvas></div>
<script src="/capture.js" type="module"></script>`;
const script = `
import { V86 } from './libv86.mjs';
import { connectBrowserLan, serveBrowserLan } from './network.js';
const master = ${JSON.stringify(master)};
const restore = ${traceSignIn};
const state = restore && await new Response((await fetch(master.startupState)).body
    .pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
serveBrowserLan();
const vm = window.vm = new V86({
    wasm_path: '/v86.wasm',
    bios: { url: '/runtime/seabios.bin' },
    vga_bios: { url: '/runtime/vgabios.bin' },
    hda: { url: master.url, size: master.size, async: true,
        fixed_chunk_size: master.readChunkSize || [131072, 65536, 32768, 16384, 8192, 4096].find(size => master.size % size === 0) },
    initial_state: state && { buffer: state },
    memory_size: ${exhibit.ram} * 1024 * 1024,
    vga_memory_size: ${exhibit.video} * 1024 * 1024,
    cpuid_level: ${exhibit.cpuid},
    screen_container: document.getElementById('crt'),
    boot_order: 0x132,
    acpi: false,
    autostart: false,
    disable_mouse: false,
});
vm.add_listener('emulator-ready', () => {
    const disk = vm.v86.cpu.devices.ide.primary.master.buffer;
    const blocks = (master.startupDiskBlocks || []).map(([index, hex]) =>
        [index, Uint8Array.from(hex.match(/../g), byte => Number.parseInt(byte, 16))]);
    if (!restore) disk.set_state([blocks]);
    connectBrowserLan(vm.bus);
    vm.run();
});
`;
const ranges = new Map();
const server = createServer(async (req, res) => {
    const headers = {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
        'Cross-Origin-Resource-Policy': 'same-origin',
    };
    const path = req.url;
    if (path === '/') return res.writeHead(200, { ...headers, 'Content-Type': 'text/html' }).end(html);
    if (path === '/capture.js') return res.writeHead(200, { ...headers, 'Content-Type': 'text/javascript' }).end(script);
    if (path === '/state' && req.method === 'POST') {
        await pipeline(req, createWriteStream(output, { flags: 'wx' }));
        return res.writeHead(200).end('saved');
    }
    if (!mapping.has(path)) return res.writeHead(404).end();
    const [file, type] = mapping.get(path);
    const size = statSync(file).size;
    const [, begin, last] = req.headers.range?.match(/bytes=(\d+)-(\d+)/) || [];
    const from = Number(begin ?? 0);
    const to = Number(last ?? size - 1);
    if (from > to || to >= size) return res.writeHead(416).end();
    if (trace && path === master.url && begin) ranges.set(from, Math.max(ranges.get(from) || 0, to - from + 1));
    res.writeHead(begin ? 206 : 200, {
        ...headers, 'Content-Type': type, 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes',
        ...(begin ? { 'Content-Range': `bytes ${from}-${to}/${size}` } : {}),
    });
    createReadStream(file, { start: from, end: to }).pipe(res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 840 } });
    page.on('pageerror', error => console.error(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const canvas = page.locator('#crt canvas');
    let submitted = false;
    const attempts = trace && !traceDesktop && !traceConsole ? 25 : 65;
    for (let attempt = 0; attempt < attempts; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        let stdout;
        let image;
        if (await canvas.isVisible()) {
            const data = await canvas.evaluate(element => element.toDataURL().split(',')[1]);
            image = Buffer.from(data, 'base64');
            stdout = recognize(image, '11');
        } else {
            const text = await page.locator('#crt > div').innerText();
            if (/not properly shut down|run ScanDisk|Checking disks for errors/i.test(text)) {
                throw new Error(`${id} presents a disk check during startup.`);
            }
            if (!trace || !traceConsole) continue;
            stdout = text;
        }
        const cropArea = submitted && traceSignIn ? '88%x22%+0+48' : promptCrop;
        const match = submitted && traceSignIn ? /Program Manager/i : ready;
        if (image && cropArea && !match.test(stdout)) {
            const { stdout: crop, error } = spawnSync('magick', [
                'png:-', '-gravity', 'north', '-crop', cropArea, '+repage', '-filter', 'point', '-resize', '200%', 'png:-',
            ], { input: image });
            if (error) throw error;
            stdout += '\n' + recognize(crop, '6');
        }
        if (/Microsoft ScanDisk|not properly shut down|Checking disks for errors|CHKDSK is verifying/i.test(stdout)) {
            throw new Error(`${id} presents a disk check during startup.`);
        }
        if (traceSignIn && !submitted && ready.test(stdout)) {
            await page.evaluate(() => window.vm.keyboard_send_scancodes([0x1d, 0x38, 0xe0, 0x53, 0xe0, 0xd3, 0xb8, 0x9d]));
            await page.waitForTimeout(1500);
            await page.keyboard.type('infinitepc', { delay: 110 });
            await page.keyboard.press('Enter');
            submitted = true;
            continue;
        }
        if (traceDesktop) {
            if (!submitted && /Network Password|Microsoft Networking/i.test(stdout)) {
                await page.keyboard.press('Escape', { delay: 120 });
                submitted = true;
                continue;
            }
            const { stdout: icon } = spawnSync('magick', [
                'png:-', '-gravity', 'northwest', '-crop', '69x16+2+36', '+repage', '-filter', 'point', '-resize', '600%', 'png:-',
            ], { input: image });
            if (!desktop.test(stdout) && !desktop.test(recognize(icon, '7'))) continue;
        } else if ((traceSignIn && !submitted) || !match.test(stdout)) continue;
        if (trace) {
            writeFileSync(output, JSON.stringify({
                sha256: master.sha256, ready: true, includesSignIn: traceSignIn, ranges: [...ranges],
            }), { flag: 'wx' });
            console.log({ exhibit: id, master: master.sha256, ranges: ranges.size });
            break;
        }
        const bytes = await page.evaluate(async () => {
            await window.vm.stop();
            const state = await window.vm.save_state();
            const compressed = new Blob([state]).stream().pipeThrough(new CompressionStream('gzip'));
            const response = await fetch('/state', { method: 'POST', body: await new Response(compressed).blob() });
            if (!response.ok) throw new Error('Could not save state.');
            return state.byteLength;
        });
        console.log({ exhibit: id, master: master.sha256, originalBytes: bytes, gzipBytes: statSync(output).size });
        break;
    }
    if (trace && !traceSignIn && !traceDesktop && !existsSync(output) && ranges.size) {
        writeFileSync(output, JSON.stringify({ sha256: master.sha256, ready: false, ranges: [...ranges] }), { flag: 'wx' });
        console.log({ exhibit: id, master: master.sha256, earlyRanges: ranges.size });
    }
    if (!existsSync(output) || !statSync(output).size) {
        await page.locator('#crt').screenshot({ path: `${output}.png` });
        throw new Error(`No desktop was captured for ${id}. See ${output}.png.`);
    }
} finally {
    await browser.close();
    server.close();
}
