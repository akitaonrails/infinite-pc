async function readExactBytes(response, size, errorMessage) {
    if (!Number.isSafeInteger(size) || size < 0 || !response.body) {
        await response.body?.cancel().catch(() => {});
        throw new Error(errorMessage);
    }
    const bytes = new Uint8Array(size);
    const reader = response.body.getReader();
    let offset = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (offset + value.byteLength > size) {
                await reader.cancel().catch(() => {});
                throw new Error(errorMessage);
            }
            bytes.set(value, offset);
            offset += value.byteLength;
        }
    } finally {
        reader.releaseLock();
    }
    if (offset !== size) throw new Error(errorMessage);
    return bytes;
}

export async function readDiskImage(url, { name, size }) {
    const response = await fetch(url);
    if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new Error(`Could not load ${name} (HTTP ${response.status}).`);
    }
    return (await readExactBytes(response, size, `Incorrect image size for ${name}.`)).buffer;
}

// Look for the ISO 9660 volume descriptor in sector 16, with or without raw sector headers.
export async function isIsoImage(file) {
    const starts = [16 * 2048, 16 * 2352 + 16, 16 * 2352 + 24];
    for (const start of starts) {
        if (await file.slice(start + 1, start + 6).text() === 'CD001') return true;
    }
    return false;
}

export async function readDiskRange(url, start, end, options) {
    const response = await fetch(url, { headers: { Range: `bytes=${start}-${end - 1}` }, ...options });
    if (response.status !== 206) {
        await response.body?.cancel().catch(() => {});
        throw new Error('The server did not return a disk range.');
    }
    // Some cross-origin deployments do not expose this header to JavaScript.
    const range = response.headers.get('Content-Range');
    if (range && range.split('/')[0] !== `bytes ${start}-${end - 1}`) {
        await response.body?.cancel().catch(() => {});
        throw new Error('The server returned a different disk range.');
    }
    return readExactBytes(response, end - start, 'The disk range has an incorrect length.');
}

// Slow connections may need minutes for a snapshot. Give up only when no data arrives.
export async function readCompressedMedia(url, resolve, stallLimit = 20000) {
    if (!url || !globalThis.DecompressionStream) return undefined;
    const controller = new AbortController();
    let timer;
    const progress = () => {
        clearTimeout(timer);
        timer = setTimeout(() => controller.abort(), stallLimit);
    };
    progress();
    try {
        const response = await fetch(resolve(url), { signal: controller.signal });
        if (!response.ok) return undefined;
        const body = response.body.pipeThrough(new TransformStream({
            transform(chunk, stream) {
                progress();
                stream.enqueue(chunk);
            },
        })).pipeThrough(new DecompressionStream('gzip'));
        return await new Response(body).arrayBuffer();
    } catch {
        return undefined;
    } finally {
        clearTimeout(timer);
    }
}

// Browsers slow timers down in hidden tabs, where waiting would stall the guest.
function afterCommand(finish) {
    if (globalThis.document?.hidden) queueMicrotask(finish);
    else setTimeout(finish, 0);
}

// Real drives never finish before the guest has sent the whole command. v86 answers reads it
// already holds that fast, and Windows 9x then misses the interrupt and waits for its timeout.
export function finishAfterCommand(buffer) {
    if (typeof buffer?.get !== 'function' || typeof buffer.set !== 'function') return;
    const get = buffer.get.bind(buffer);
    const set = buffer.set.bind(buffer);
    buffer.get = (offset, length, done, options) =>
        get(offset, length, bytes => afterCommand(() => done(bytes)), options);
    buffer.set = (offset, bytes, done) => set(offset, bytes, () => afterCommand(done));
}

const blockSize = 128 * 1024;
const cachedBlocks = 1024;
// A distant origin takes longer to answer than to send this much, and files are mostly contiguous.
const readAheadSize = 8 * blockSize;
const maxReadsAhead = 14;

export function cacheHostedReads(buffer, image, mergeWrites = false) {
    if (!image?.async || !image.url || !Number.isSafeInteger(image.size) || image.size <= 0
        || buffer?.filename !== image.url || buffer.byteLength !== image.size || typeof buffer.get !== 'function') return;
    if (mergeWrites && (typeof buffer.get_from_cache !== 'function' || typeof buffer.handle_read !== 'function')) return;

    const blocks = new Map();
    let readsAhead = 0;
    const readOriginal = buffer.get.bind(buffer);
    function store(start, block) {
        blocks.set(start, block);
        if (blocks.size > cachedBlocks) blocks.delete(blocks.keys().next().value);
    }

    function fetchBlock(start, options) {
        const block = readDiskRange(image.url, start, Math.min(start + blockSize, image.size), options);
        block.catch(() => {
            if (blocks.get(start) === block) blocks.delete(start);
        });
        store(start, block);
        return block;
    }

    // Fetch the rest of the surrounding area. A slow connection stays free for the reads the guest waits on.
    function readAhead(missed) {
        const first = missed - missed % readAheadSize;
        for (let start = first; start < Math.min(first + readAheadSize, image.size); start += blockSize) {
            if (blocks.has(start) || readsAhead >= maxReadsAhead) continue;
            readsAhead++;
            const finished = () => { readsAhead--; };
            // Browsers queue simultaneous requests for one URL behind its HTTP cache entry, so stay out of it.
            fetchBlock(start, { priority: 'low', cache: 'no-store' }).then(finished, finished);
        }
    }

    function getBlock(start) {
        const cached = blocks.get(start);
        if (cached) {
            // Reinsert the block so the least recently used one is dropped first.
            blocks.delete(start);
            store(start, cached);
            return cached;
        }
        const block = fetchBlock(start);
        readAhead(start);
        return block;
    }

    async function read(offset, length, signal) {
        const result = new Uint8Array(length);
        for (let written = 0; written < length;) {
            signal?.throwIfAborted();
            const position = offset + written;
            const start = position - position % blockSize;
            const block = await getBlock(start);
            const from = position - start;
            const count = Math.min(length - written, block.length - from);
            result.set(block.subarray(from, from + count), written);
            written += count;
        }
        return result;
    }

    buffer.get = (offset, length, done, options) => {
        const signal = options?.signal;
        if (signal?.aborted) return;
        if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(length)
            || length <= 0 || length > blockSize || offset + length > image.size
            || (mergeWrites && (offset % 256 || length % 256))) {
            return readOriginal(offset, length, done, options);
        }
        const existing = mergeWrites && buffer.get_from_cache(offset, length);
        if (existing) return done(existing);
        read(offset, length, signal).then(bytes => {
            if (signal?.aborted) return;
            // Reapply writes after the fetch so writes made while it was in flight also win.
            if (mergeWrites) buffer.handle_read(offset, length, bytes);
            done(bytes);
        }, () => {
            if (!signal?.aborted) readOriginal(offset, length, done, options);
        });
    };
}
