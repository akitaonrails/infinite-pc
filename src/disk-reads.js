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

export async function readDiskRange(url, start, end) {
    const response = await fetch(url, { headers: { Range: `bytes=${start}-${end - 1}` } });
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
