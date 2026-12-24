import assert from 'node:assert/strict';
import test from 'node:test';
import { readDiskImage, readDiskRange } from '../src/disk-reads.js';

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
