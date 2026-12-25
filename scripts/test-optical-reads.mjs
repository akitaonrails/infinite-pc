import assert from 'node:assert/strict';
import test from 'node:test';
import { cacheHostedCd } from '../src/optical-reads.js';

const sizeOfBlock = 128 * 1024;
const url = 'https://media.example/office.iso';

function medium(size, image = { url, async: true, size }) {
    const reads = [];
    const buffer = {
        filename: url,
        byteLength: size,
        get(offset, length, done) {
            reads.push([offset, length]);
            done(new Uint8Array(length).fill(255));
        },
    };
    const emulator = { v86: { cpu: { devices: { cdrom: { buffer } } } } };
    cacheHostedCd(emulator, image);
    return { buffer, reads, read: (offset, length) => new Promise(resolve => buffer.get(offset, length, resolve)) };
}

function rangedResponses(t) {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (source, { headers }) => {
        assert.equal(source, url);
        const [start, end] = headers.Range.match(/\d+/g).map(Number);
        requests.push([start, end]);
        const bytes = new Uint8Array(end - start + 1).fill(Math.floor(start / sizeOfBlock));
        return new Response(bytes, { status: 206, headers: { 'Content-Range': `bytes ${start}-${end}/*` } });
    });
    return requests;
}

test('A mounted CD shares aligned reads across sequential and overlapping requests', async t => {
    const requests = rangedResponses(t);
    const disc = medium(3 * sizeOfBlock);
    const offset = sizeOfBlock - 2;
    const data = await Promise.all([disc.read(offset, 4), disc.read(offset + 2, 2)]);
    assert.deepEqual(data, [Uint8Array.of(0, 0, 1, 1), Uint8Array.of(1, 1)]);
    assert.deepEqual(await disc.read(0, 2), Uint8Array.of(0, 0));
    assert.deepEqual(requests, [0, 1, 2].map(index => [index * sizeOfBlock, (index + 1) * sizeOfBlock - 1]));
    assert.deepEqual(disc.reads, []);
});

test('A short final ISO block and replacing the disc each read the correct ranges', async t => {
    const requests = rangedResponses(t);
    const size = sizeOfBlock + 2048;
    const first = medium(size);
    assert.deepEqual(await first.read(size - 2, 2), Uint8Array.of(1, 1));
    const second = medium(size);
    assert.deepEqual(await second.read(size - 2, 2), Uint8Array.of(1, 1));
    const wholeDisc = [[sizeOfBlock, size - 1], [0, sizeOfBlock - 1]];
    assert.deepEqual(requests, [...wholeDisc, ...wholeDisc]);
});

test('The read cache evicts cold blocks after 128 MiB', async t => {
    const requests = rangedResponses(t);
    const disc = medium(1025 * sizeOfBlock);
    for (let index = 0; index < 1024; index++) await disc.read(index * sizeOfBlock, 1);
    await disc.read(0, 1);
    await disc.read(1024 * sizeOfBlock, 1);
    await disc.read(0, 1);
    assert.equal(requests.length, 1025);
    await disc.read(sizeOfBlock, 1);
    assert.deepEqual(requests[1025], [sizeOfBlock, 2 * sizeOfBlock - 1]);
});

test('A missed read fetches the surrounding MiB and leaves a slow connection to the guest', async t => {
    const priorities = [];
    t.mock.method(globalThis, 'fetch', (_url, { headers, priority, cache }) => {
        priorities.push([Number(/\d+/.exec(headers.Range)[0]) / sizeOfBlock, priority, cache]);
        return new Promise(() => {});
    });
    const disc = medium(64 * sizeOfBlock);
    for (const index of [2, 3, 20, 40, 50]) disc.buffer.get(index * sizeOfBlock, 1, () => {});
    // The guest's own read goes first. Its neighbors follow, so the read of block 3 sends nothing new.
    assert.deepEqual(priorities.slice(0, 8), [[2, undefined, undefined],
        ...[0, 1, 3, 4, 5, 6, 7].map(index => [index, 'low', 'no-store'])]);
    assert.deepEqual(priorities[8], [20, undefined, undefined]);
    // Two areas are still on their way, so later misses only fetch what the guest needs.
    assert.deepEqual(priorities.slice(16), [[40, undefined, undefined], [50, undefined, undefined]]);
});

test('A failed aligned range falls back to v86 and can be retried on a later read', async t => {
    const sending = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }));
    const disc = medium(sizeOfBlock);
    assert.deepEqual(await disc.read(2048, 2), Uint8Array.of(255, 255));
    assert.deepEqual(disc.reads, [[2048, 2]]);
    sending.mock.mockImplementation(async () => new Response(new Uint8Array(sizeOfBlock), { status: 206 }));
    assert.deepEqual(await disc.read(2048, 2), Uint8Array.of(0, 0));
});

test('A cancelled guest read does not complete or prevent another reader from using the block', async t => {
    let respond;
    t.mock.method(globalThis, 'fetch', () => new Promise(resolve => { respond = resolve; }));
    const disc = medium(sizeOfBlock);
    const cancel = new AbortController();
    const done = t.mock.fn();
    disc.buffer.get(2048, 2, done, { signal: cancel.signal });
    const surviving = disc.read(4096, 2);
    cancel.abort();
    respond(new Response(new Uint8Array(sizeOfBlock), { status: 206 }));
    assert.deepEqual(await surviving, Uint8Array.of(0, 0));
    assert.equal(done.mock.callCount(), 0);
});

test('Local media retain the emulator reader', async t => {
    const fetchDisk = t.mock.method(globalThis, 'fetch');
    const disc = medium(sizeOfBlock, { buffer: new ArrayBuffer(2048), async: true });
    assert.deepEqual(await disc.read(0, 2), Uint8Array.of(255, 255));
    assert.equal(fetchDisk.mock.callCount(), 0);
});
