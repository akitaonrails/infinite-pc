import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

const base = 'https://site.example/media/objects/';
const image = `${'a'.repeat(64)}.img`;
const manifest = base + `${'b'.repeat(64)}.pcem-boot.json`;
const asset = `${'c'.repeat(64)}.pcem-boot.gz`;
const disk = base + image;
const block = 1024 * 1024;
const size = 5 * block + 512;
let copies = 0;

// Load a fresh copy of the reader with a synthetic disk and startup cache.
async function load(t, { archive, later }) {
    const launcher = new URL('https://site.example/runtime/pcem/index-cache-v4.html');
    launcher.search = new URLSearchParams({
        disk: new URL(disk).pathname, 'disk-cache': new URL(manifest).pathname,
    });
    Object.defineProperty(globalThis, 'location', { configurable: true, value: launcher });
    t.after(() => { delete globalThis.location; });
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url) === manifest) {
            const response = Response.json({ image, asset, size, bytes: 4, ranges: [[8, 12, 0]], later });
            Object.defineProperty(response, 'url', { value: manifest });
            return response;
        }
        if (String(url) === base + asset) return archive(options.signal);
        const [, start, end] = /^bytes=(\d+)-(\d+)$/.exec(options.headers.Range).map(Number);
        requests.push(start / block);
        const bytes = new Uint8Array(Math.max(0, Math.min(end + 1, size) - start));
        for (let index = 0; index < bytes.length; index += 512) bytes[index] = start / block + 1;
        return new Response(bytes, { status: bytes.length ? 206 : 416 });
    });
    const { fetchDiskRange } = await import(`../deploy/pcem-startup-reads.js?copy=${copies++}`);
    const read = async (start, end) => {
        const response = await fetchDiskRange(disk, { headers: { Range: `bytes=${start}-${end - 1}` } });
        assert.equal(response.status, 206);
        return new Uint8Array(await response.arrayBuffer());
    };
    return { read, requests };
}

const packed = gzipSync(Uint8Array.of(1, 2, 3, 4));

test('PCem serves a covered startup range without a disk request', async t => {
    const { read, requests } = await load(t, { archive: () => new Response(packed) });
    assert.deepEqual(await read(9, 11), Uint8Array.of(2, 3));
    assert.deepEqual(requests, []);
});

test('A startup cache that keeps arriving outlasts the stall limit', async t => {
    let stream;
    const { read, requests } = await load(t, {
        archive: () => new Response(new ReadableStream({ start(controller) { stream = controller; } })),
    });
    while (!stream) await new Promise(setImmediate);
    for (const byte of packed) {
        t.mock.timers.tick(15_000);
        stream.enqueue(Uint8Array.of(byte));
        await new Promise(setImmediate);
    }
    stream.close();
    await new Promise(setImmediate);
    assert.deepEqual(await read(8, 12), Uint8Array.of(1, 2, 3, 4));
    assert.deepEqual(requests, []);
});

test('A stalled startup cache falls back to the disk image', async t => {
    let aborted = false;
    let started = false;
    const { read, requests } = await load(t, {
        archive: signal => new Response(new ReadableStream({
            start(controller) {
                started = true;
                signal.addEventListener('abort', () => { aborted = true; controller.error(signal.reason); });
            },
        })),
    });
    while (!started) await new Promise(setImmediate);
    t.mock.timers.tick(20_000);
    for (let turn = 0; turn < 5; turn++) await new Promise(setImmediate);
    assert.equal(aborted, true);
    assert.equal((await read(8, 12)).length, 4);
    assert.deepEqual(requests, [8 / block]);
});

test('A read outside the startup cache requests exactly its own range', async t => {
    const { read, requests } = await load(t, { archive: () => new Response(packed) });
    assert.equal((await read(block, block + 512)).length, 512);
    assert.deepEqual(requests, [1]);
});

test('PCem fetches the listed later reads once the startup cache is complete', async t => {
    const part = 128 * 1024;
    const { read, requests } = await load(t, {
        archive: () => new Response(packed), later: [2 * block + part, 2 * block, 5 * block],
    });
    for (let turn = 0; turn < 50 && requests.length < 3; turn++) await new Promise(setImmediate);
    assert.deepEqual(requests, [2 + part / block, 2, 5]);
    const bytes = await read(2 * block + 512, 2 * block + 2 * part);
    assert.equal(bytes.length, 2 * part - 512);
    assert.ok(bytes.every((value, index) => index % 512 || value));
    assert.equal((await read(5 * block, size)).length, 512);
    assert.equal(requests.length, 3);
    await read(2 * block, 2 * block + 512);
    assert.equal(requests.length, 4);
});

test('A failed later read goes back to the disk image', async t => {
    const { read, requests } = await load(t, { archive: () => new Response(packed), later: [block] });
    const fetchDisk = globalThis.fetch;
    let failures = 0;
    globalThis.fetch = (url, options) => {
        if (options?.priority !== 'low') return fetchDisk(url, options);
        failures++;
        return Promise.reject(new TypeError('Failed to fetch'));
    };
    for (let turn = 0; turn < 50 && !failures; turn++) await new Promise(setImmediate);
    assert.equal(failures, 1);
    assert.equal((await read(block, block + 512)).length, 512);
    assert.deepEqual(requests, [1]);
});
