const parameters = new URLSearchParams(location.search);
const disk = parameters.get('disk');
const manifest = parameters.get('disk-cache');
const maxBytes = 96 * 1024 * 1024;
const objectDirectory = url => url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1);

async function loadCache() {
    if (!disk || !manifest || !globalThis.DecompressionStream) return;
    const source = new URL(disk, location.href);
    const descriptor = new URL(manifest, location.href);
    const image = source.pathname.split('/').at(-1);
    if (!/^[a-f0-9]{64}\.img$/.test(image) || source.origin !== descriptor.origin
        || objectDirectory(source) !== objectDirectory(descriptor)
        || !/\/[a-f0-9]{64}\.pcem-boot\.json$/.test(descriptor.pathname)) return;

    const signal = AbortSignal.timeout(18_000);
    const metadata = await fetch(descriptor, { signal });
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

    const response = await fetch(new URL(asset, descriptor), { signal });
    if (!response.ok) return;
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (data.byteLength === bytes) return { disk: source.href, size, ranges, data };
}

let startup = loadCache().catch(() => undefined);
setTimeout(() => { startup = undefined; }, 90_000);

export async function fetchDiskRange(url, options) {
    const match = startup && /^bytes=(\d+)-(\d+)$/.exec(options?.headers?.Range);
    if (!match) return fetch(url, options);
    const cache = await startup;
    if (url !== cache?.disk) return fetch(url, options);
    const start = Number(match[1]);
    const end = Number(match[2]) + 1;
    const range = cache.ranges.find(([first, last]) => first <= start && last >= end);
    if (!range) return fetch(url, options);
    const [first, , offset] = range;
    return new Response(new Uint8Array(cache.data, offset + start - first, end - start), {
        status: 206,
        headers: { 'Content-Range': `bytes ${start}-${end - 1}/${cache.size}` },
    });
}
