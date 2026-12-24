#!/usr/bin/env node
// Capture the Windows 98 SE desktop from the prepared, clean catalog on a loopback server.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, createWriteStream, existsSync, readFileSync, statSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createGzip } from 'node:zlib';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const base = process.argv[2];
const output = process.argv[3];
if (!base || !output || existsSync(output)) {
    throw new Error('Pass a prepared media root and a new output .gz path.');
}
const master = JSON.parse(readFileSync(join(base, 'media/index-win98-clean-v1.json'))).win98se[0];
if (master.drive !== 'hda' || !master.startupDiskBlocks) {
    throw new Error('Prepare the clean Windows 98 catalog before capturing its desktop.');
}
const mapping = new Map([
    ['/libv86.mjs', ['node_modules/v86/build/libv86.mjs', 'text/javascript']],
    ['/v86.wasm', ['node_modules/v86/build/v86.wasm', 'application/wasm']],
    ['/runtime/seabios.bin', [join(base, 'runtime/seabios.bin'), 'application/octet-stream']],
    ['/runtime/vgabios.bin', [join(base, 'runtime/vgabios.bin'), 'application/octet-stream']],
    [master.url, [join(base, master.url), 'application/octet-stream']],
]);
const html = `<div id="crt"><div style="white-space:pre;font:14px monospace;line-height:14px"></div><canvas hidden></canvas></div>
<script src="/capture.js" type="module"></script>`;
const script = `
import { V86 } from './libv86.mjs';
const master = ${JSON.stringify(master)};
const vm = window.vm = new V86({
    wasm_path: '/v86.wasm',
    bios: { url: '/runtime/seabios.bin' },
    vga_bios: { url: '/runtime/vgabios.bin' },
    hda: { url: master.url, size: master.size, async: true, fixed_chunk_size: master.readChunkSize },
    memory_size: 128 * 1024 * 1024,
    vga_memory_size: 8 * 1024 * 1024,
    screen_container: document.getElementById('crt'),
    boot_order: 0x132,
    acpi: false,
    autostart: false,
    disable_mouse: false,
});
vm.add_listener('emulator-ready', () => {
    const disk = vm.v86.cpu.devices.ide.primary.master.buffer;
    const blocks = master.startupDiskBlocks.map(([index, hex]) =>
        [index, Uint8Array.from(hex.match(/../g), byte => Number.parseInt(byte, 16))]);
    disk.set_state([blocks]);
    vm.run();
});
`;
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
        await pipeline(req, createGzip({ level: 6 }), createWriteStream(output, { flags: 'wx' }));
        return res.writeHead(200).end('saved');
    }
    if (!mapping.has(path)) return res.writeHead(404).end();
    const [file, type] = mapping.get(path);
    const size = statSync(file).size;
    const [, begin, last] = req.headers.range?.match(/bytes=(\d+)-(\d+)/) || [];
    const from = Number(begin ?? 0);
    const to = Number(last ?? size - 1);
    if (from > to || to >= size) return res.writeHead(416).end();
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
    for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (!await canvas.isVisible()) continue;
        const data = await canvas.evaluate(element => element.toDataURL().split(',')[1]);
        const { stdout = '' } = spawnSync('tesseract', ['stdin', 'stdout', '--psm', '11'], {
            input: Buffer.from(data, 'base64'), encoding: 'utf8', env: { ...process.env, OMP_THREAD_LIMIT: '1' },
        });
        if (!/[FR]ecycle Bin|[MH]y Documents/i.test(stdout)) continue;
        const bytes = await page.evaluate(async () => {
            await window.vm.stop();
            const state = await window.vm.save_state();
            const response = await fetch('/state', { method: 'POST', body: state });
            if (!response.ok) throw new Error('Could not save state.');
            return state.byteLength;
        });
        console.log({ master: master.sha256, originalBytes: bytes, gzipBytes: statSync(output).size });
        break;
    }
    if (!existsSync(output) || !statSync(output).size) throw new Error('No desktop was captured.');
} finally {
    await browser.close();
    server.close();
}
