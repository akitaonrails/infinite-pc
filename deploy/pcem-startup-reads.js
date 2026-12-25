const parameters = new URLSearchParams(location.search);
const disk = parameters.get('disk');
const manifest = parameters.get('disk-cache');
const maxBytes = 96 * 1024 * 1024;
const stallLimit = 20_000;
const cacheGrace = 1_500;
const idleLimit = 90_000;
const objectDirectory = url => url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1);

// Slow connections may take minutes. Cancel only when no data arrives.
function stallGuard() {
    const controller = new AbortController();
    let timer;
    const progress = () => {
        clearTimeout(timer);
        timer = setTimeout(() => controller.abort(), stallLimit);
    };
    progress();
    return { signal: controller.signal, progress, done: () => clearTimeout(timer) };
}

async function openCache(guard) {
    if (!disk || !manifest || !globalThis.DecompressionStream) return;
    const source = new URL(disk, location.href);
    const descriptor = new URL(manifest, location.href);
    const image = source.pathname.split('/').at(-1);
    if (!/^[a-f0-9]{64}\.img$/.test(image) || source.origin !== descriptor.origin
        || objectDirectory(source) !== objectDirectory(descriptor)
        || !/\/[a-f0-9]{64}\.pcem-boot\.json$/.test(descriptor.pathname)) return;

    const metadata = await fetch(descriptor, { signal: guard.signal });
    if (!metadata.ok) return;
    const { image: cachedImage, asset, size, bytes, ranges } = await metadata.json();
    if (cachedImage !== image || !/^[a-f0-9]{64}\.pcem-boot\.gz$/.test(asset) || !Number.isSafeInteger(size)
        || !Number.isSafeInteger(bytes) || bytes <= 0 || bytes > maxBytes
        || !Array.isArray(ranges) || ranges.length > 1024 || metadata.url !== descriptor.href) return;

    let packed = 0;
    let previousEnd = 0;
    for (const [start, end, offset] of ranges) {
        if (![start, end, offset].every(Number.isSafeInteger) || start < previousEnd
            || end <= start || end > size || offset !== packed) return;
        previousEnd = end;
        packed += end - start;
    }
    if (packed !== bytes) return;

    const response = await fetch(new URL(asset, descriptor), { signal: guard.signal });
    if (!response.ok) return;
    return { disk: source.href, size, ranges, data: new Uint8Array(bytes), received: 0, started: performance.now(), waiters: new Set(), response };
}

function settle(cache) {
    for (const waiter of cache.waiters) {
        if (cache.received < waiter.end && !cache.failed) continue;
        cache.waiters.delete(waiter);
        waiter.resolve(cache.received >= waiter.end);
    }
}

async function fill(cache, guard) {
    try {
        const counted = cache.response.body.pipeThrough(new TransformStream({
            transform(chunk, controller) {
                guard.progress();
                controller.enqueue(chunk);
            },
        }));
        const reader = counted.pipeThrough(new DecompressionStream('gzip')).getReader();
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            cache.data.set(value, cache.received);
            cache.received += value.byteLength;
            settle(cache);
        }
        if (cache.received !== cache.data.byteLength) throw new Error('The startup cache is incomplete.');
    } catch {
        cache.failed = true;
        startup = undefined;
    } finally {
        guard.done();
        delete cache.response;
        settle(cache);
    }
}

let idleTimer;
function keepCache() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { startup = undefined; }, idleLimit);
}

const guard = stallGuard();
let startup = openCache(guard).then(cache => {
    if (!cache) guard.done();
    else {
        keepCache();
        fill(cache, guard);
    }
    return cache;
}, () => { guard.done(); });

function partial(bytes, start, size) {
    return new Response(bytes, {
        status: 206,
        headers: { 'Content-Range': `bytes ${start}-${start + bytes.byteLength - 1}/${size}` },
    });
}

// Use the network when the requested bytes are still far back in the download.
async function readCache(cache, start, end) {
    const range = cache.ranges.find(([first, last]) => first <= start && last >= end);
    if (!range) return;
    const from = range[2] + start - range[0];
    const to = from + end - start;
    if (cache.received < to) {
        const rate = cache.received / (performance.now() - cache.started);
        if (cache.failed || (rate && (to - cache.received) / rate > cacheGrace)) return;
        let timer;
        const arrived = await Promise.race([
            new Promise(resolve => { cache.waiters.add({ end: to, resolve }); }),
            new Promise(resolve => { timer = setTimeout(resolve, cacheGrace, false); }),
        ]);
        clearTimeout(timer);
        if (!arrived) return;
    }
    keepCache();
    return partial(cache.data.slice(from, to), start, cache.size);
}

export async function fetchDiskRange(url, options) {
    const match = startup && /^bytes=(\d+)-(\d+)$/.exec(options?.headers?.Range);
    const cache = match && await startup;
    const cached = url === cache?.disk && await readCache(cache, Number(match[1]), Number(match[2]) + 1);
    return cached || fetch(url, options);
}
