import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { cacheHostedReads, finishAfterCommand, isIsoImage, readCompressedMedia, readDiskImage, readDiskRange } from '../src/disk-reads.js';

const url = 'https://media.example/disk.img?pc-media=refreshed';

test('A full disk request preserves the refreshed URL and validates its length', async t => {
    const fetchDisk = t.mock.method(globalThis, 'fetch', async () => new Response(Uint8Array.of(1, 2)));
    const entry = { name: 'Install disk', size: 2 };
    assert.deepEqual(new Uint8Array(await readDiskImage(url, entry)), Uint8Array.of(1, 2));
    assert.deepEqual(fetchDisk.mock.calls[0].arguments, [url]);
    await assert.rejects(readDiskImage(url, { ...entry, size: 3 }), /Incorrect image size/);
    fetchDisk.mock.mockImplementation(async () => new Response(null, { status: 404 }));
    await assert.rejects(readDiskImage(url, entry), /Install disk.*404/);
});

test('A byte range uses an inclusive HTTP end and works without an exposed Content-Range', async t => {
    const fetchDisk = t.mock.method(globalThis, 'fetch', async () =>
        new Response(Uint8Array.of(7, 8), { status: 206 }));
    assert.deepEqual(await readDiskRange(url, 10, 12), Uint8Array.of(7, 8));
    assert.deepEqual(fetchDisk.mock.calls[0].arguments, [url, { headers: { Range: 'bytes=10-11' } }]);
});

test('A byte range rejects full responses, shifted ranges and short reads', async t => {
    const fetchDisk = t.mock.method(globalThis, 'fetch', async () => new Response(Uint8Array.of(7, 8)));
    await assert.rejects(readDiskRange(url, 10, 12), /did not return a disk range/);
    fetchDisk.mock.mockImplementation(async () => new Response(Uint8Array.of(7, 8), {
        status: 206, headers: { 'Content-Range': 'bytes 11-12/100' },
    }));
    await assert.rejects(readDiskRange(url, 10, 12), /different disk range/);
    fetchDisk.mock.mockImplementation(async () => new Response(Uint8Array.of(7), {
        status: 206, headers: { 'Content-Range': 'bytes 10-11/100' },
    }));
    await assert.rejects(readDiskRange(url, 10, 12), /incorrect length/);
});

test('An oversized chunked disk response is cancelled at the declared image size', async t => {
    let cancelled = false;
    const body = new ReadableStream({
        start(controller) {
            controller.enqueue(Uint8Array.of(1, 2));
            controller.enqueue(Uint8Array.of(3));
        },
        cancel() { cancelled = true; },
    });
    t.mock.method(globalThis, 'fetch', async () => new Response(body));
    await assert.rejects(readDiskImage(url, { name: 'Floppy', size: 2 }), /Incorrect image size/);
    assert.equal(cancelled, true);
});

test('An unaligned hard disk batches reads, clips the last block and preserves concurrent guest writes', async t => {
    const boundary = 128 * 1024;
    const size = boundary + 512;
    const marks = new Map();
    const offsets = [];
    const fetchDisk = t.mock.method(globalThis, 'fetch', async (_url, { headers }) => {
        offsets.push(headers.Range);
        const [, start, end] = /^bytes=(\d+)-(\d+)$/.exec(headers.Range);
        return new Response(new Uint8Array(Number(end) - Number(start) + 1).fill(4), { status: 206 });
    });
    const buffer = {
        filename: url,
        byteLength: size,
        get() { assert.fail('Expected a batched hard disk read'); },
        get_from_cache() { return undefined; },
        handle_read(offset, length, data) {
            assert.equal(length, data.length);
            for (const [position, value] of marks) data[position - offset] = value;
        },
    };
    cacheHostedReads(buffer, { url, size, async: true }, true);
    const pending = new Promise(resolve => buffer.get(boundary - 256, 768, resolve));
    marks.set(boundary, 9);
    const bytes = await pending;
    assert.deepEqual([bytes[0], bytes[256], bytes[767]], [4, 9, 4]);
    assert.deepEqual(offsets, [`bytes=0-${boundary - 1}`, `bytes=${boundary}-${size - 1}`]);

    marks.clear();
    const clean = await new Promise(resolve => buffer.get(boundary, 512, resolve));
    assert.equal(clean[0], 4);
    assert.equal(fetchDisk.mock.calls.length, 2);
});

test('A drive finishes only after the guest has sent its command', async () => {
    const events = [];
    const buffer = {
        get(offset, length, done) { done(new Uint8Array(length).fill(offset)); },
        set(offset, bytes, done) { events.push(`stored ${offset}`); done(); },
    };
    finishAfterCommand(buffer);
    buffer.get(7, 1, bytes => events.push(`read ${bytes[0]}`));
    buffer.set(3, Uint8Array.of(1), () => events.push('written'));
    events.push('command sent');
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.deepEqual(events, ['stored 3', 'command sent', 'read 7', 'written']);
    assert.doesNotThrow(() => finishAfterCommand(undefined));
});

test('A compressed snapshot survives a slow download and gives up on a stalled one', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const packed = gzipSync(Uint8Array.of(5, 6));
    let stream;
    t.mock.method(globalThis, 'fetch', async (_url, { signal }) => new Response(new ReadableStream({
        start(controller) {
            stream = controller;
            signal.addEventListener('abort', () => controller.error(signal.reason));
        },
    })));
    const slow = readCompressedMedia(url, value => value);
    await new Promise(setImmediate);
    for (const byte of packed) {
        t.mock.timers.tick(15_000);
        stream.enqueue(Uint8Array.of(byte));
        await new Promise(setImmediate);
    }
    stream.close();
    assert.deepEqual(new Uint8Array(await slow), Uint8Array.of(5, 6));

    const stalled = readCompressedMedia(url, value => value);
    await new Promise(setImmediate);
    t.mock.timers.tick(20_000);
    assert.equal(await stalled, undefined);
});

test('An ISO is recognized by its volume descriptor in plain and raw sectors', async () => {
    for (const start of [16 * 2048, 16 * 2352 + 16, 16 * 2352 + 24]) {
        const bytes = new Uint8Array(40_960);
        bytes.set(new TextEncoder().encode('CD001'), start + 1);
        assert.equal(await isIsoImage(new Blob([bytes])), true);
    }
    assert.equal(await isIsoImage(new Blob([new Uint8Array(40_960)])), false);
    assert.equal(await isIsoImage(new Blob(['too short'])), false);
});
