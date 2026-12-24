import { readDiskRange } from './disk-reads.js';

const blockSize = 128 * 1024;
const cachedBlocks = 64;

export function cacheHostedCd(emulator, image) {
    // The pinned v86 starter exposes the live ATAPI buffer after set_cdrom or emulator-ready.
    // Attach to that buffer so replacing the disc also replaces the cache.
    const buffer = emulator.v86?.cpu?.devices?.cdrom?.buffer;
    if (!image?.async || !image.url || !Number.isSafeInteger(image.size) || image.size <= 0
        || buffer?.filename !== image.url || buffer.byteLength !== image.size || typeof buffer.get !== 'function') return;

    const blocks = new Map();
    const readOriginal = buffer.get.bind(buffer);

    function getBlock(start) {
        let block = blocks.get(start);
        if (block) blocks.delete(start);
        else {
            block = readDiskRange(image.url, start, Math.min(start + blockSize, image.size));
            block.catch(() => {
                if (blocks.get(start) === block) blocks.delete(start);
            });
        }
        blocks.set(start, block);
        if (blocks.size > cachedBlocks) blocks.delete(blocks.keys().next().value);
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
            || length <= 0 || length > blockSize || offset + length > image.size) {
            return readOriginal(offset, length, done, options);
        }
        read(offset, length, signal).then(bytes => {
            if (!signal?.aborted) done(bytes);
        }, () => {
            // Keep v86's normal exact-range read and retry behavior if read-ahead fails.
            if (!signal?.aborted) readOriginal(offset, length, done, options);
        });
    };
}
