import assert from 'node:assert/strict';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

test('PCem serves a covered startup range and fetches ranges outside the cache normally', async t => {
    const base = 'https://site.example/media/objects/';
    const image = `${'a'.repeat(64)}.img`;
    const manifest = base + `${'b'.repeat(64)}.pcem-boot.json`;
    const asset = `${'c'.repeat(64)}.pcem-boot.gz`;
    const disk = base + image;
    const launcher = new URL('https://site.example/runtime/pcem/index-cache-v1.html');
    launcher.search = new URLSearchParams({ disk: new URL(disk).pathname, 'disk-cache': new URL(manifest).pathname });
    Object.defineProperty(globalThis, 'location', { configurable: true, value: launcher });
    t.after(() => { delete globalThis.location; });
    t.mock.method(globalThis, 'setTimeout', () => 0);
    const fetchRange = t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (String(url) === manifest) {
            const response = Response.json({ image, asset, size: 32, bytes: 4, ranges: [[8, 12, 0]] });
            Object.defineProperty(response, 'url', { value: manifest });
            return response;
        }
        if (String(url) === base + asset) return new Response(gzipSync(Uint8Array.of(1, 2, 3, 4)));
        assert.equal(url, disk);
        assert.equal(options.headers.Range, 'bytes=12-13');
        return new Response(Uint8Array.of(5, 6), { status: 206 });
    });
    const { fetchDiskRange } = await import('../deploy/pcem-startup-reads.js');
    const cached = await fetchDiskRange(disk, { headers: { Range: 'bytes=9-10' } });
    assert.equal(cached.status, 206);
    assert.equal(cached.headers.get('Content-Range'), 'bytes 9-10/32');
    assert.deepEqual(new Uint8Array(await cached.arrayBuffer()), Uint8Array.of(2, 3));
    assert.equal(fetchRange.mock.calls.length, 2);
    const uncached = await fetchDiskRange(disk, { headers: { Range: 'bytes=12-13' } });
    assert.deepEqual(new Uint8Array(await uncached.arrayBuffer()), Uint8Array.of(5, 6));
    assert.equal(fetchRange.mock.calls.length, 3);
});
