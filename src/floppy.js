// Conventional DOS 1.44 MB FAT12 floppy with two FAT copies and 224 root entries.
const SECTOR = 512;
const FAT = SECTOR;
const FAT_SIZE = 9 * SECTOR;
const ROOT = 19 * SECTOR;
const DATA = 33 * SECTOR;
const CAPACITY = 2880 * SECTOR;
const CLUSTERS = (CAPACITY - DATA) / SECTOR;
const decoder = new TextDecoder();
const encoder = new TextEncoder();

function name83(name) {
    const dot = name.lastIndexOf('.');
    const clean = text => text.toUpperCase().replace(/[^A-Z0-9_~-]/g, '_');
    const stem = clean(dot > 0 ? name.slice(0, dot) : name) || 'FILE';
    const ext = dot > 0 ? clean(name.slice(dot + 1)) : '';
    return stem.slice(0, 8).padEnd(8) + ext.slice(0, 3).padEnd(3);
}

function setFat(bytes, cluster, next) {
    const index = FAT + Math.floor(cluster * 1.5);
    if (cluster % 2) {
        bytes[index] = (bytes[index] & 15) | ((next & 15) << 4);
        bytes[index + 1] = next >> 4;
    } else {
        bytes[index] = next & 255;
        bytes[index + 1] = (bytes[index + 1] & 240) | (next >> 8);
    }
}

export async function transferFloppy(files) {
    if (files.length > 224) throw new Error('A transfer floppy can hold up to 224 files.');
    const bytes = new Uint8Array(CAPACITY);
    const view = new DataView(bytes.buffer);
    bytes.set([0xeb, 0x3c, 0x90]);
    bytes.set(encoder.encode('INFINIPC'), 3);
    view.setUint16(11, SECTOR, true);
    bytes[13] = 1;
    view.setUint16(14, 1, true);
    bytes[16] = 2;
    view.setUint16(17, 224, true);
    view.setUint16(19, 2880, true);
    bytes[21] = 0xf0;
    view.setUint16(22, 9, true);
    view.setUint16(24, 18, true);
    view.setUint16(26, 2, true);
    bytes[38] = 0x29;
    bytes.set(encoder.encode('TRANSFER   FAT12   '), 43);
    bytes.set([0x55, 0xaa], 510);
    bytes.set([0xf0, 0xff, 0xff], FAT);

    let cluster = 2;
    const names = new Set();
    for (const [index, file] of files.entries()) {
        const count = Math.ceil(file.size / SECTOR);
        if (cluster + count > CLUSTERS + 2) throw new Error('Files exceed the 1.44 MB transfer floppy capacity.');
        const name = name83(file.name);
        if (names.has(name)) throw new Error('Two files map to the same DOS name. Shorten or rename one.');
        names.add(name);
        const entry = ROOT + index * 32;
        bytes.set(encoder.encode(name), entry);
        bytes[entry + 11] = 0x20;
        view.setUint16(entry + 24, 33, true);
        view.setUint16(entry + 26, count ? cluster : 0, true);
        view.setUint32(entry + 28, file.size, true);
        bytes.set(new Uint8Array(await file.arrayBuffer()), DATA + (cluster - 2) * SECTOR);
        for (let block = 0; block < count; block++, cluster++) {
            setFat(bytes, cluster, block === count - 1 ? 0xfff : cluster + 1);
        }
    }
    bytes.copyWithin(FAT + FAT_SIZE, FAT, FAT + FAT_SIZE);
    return bytes;
}

export function transferFiles(bytes) {
    if (bytes.length !== CAPACITY) throw new Error('Expected an Infinite PC transfer floppy.');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint16(11, true) !== SECTOR || bytes[13] !== 1
        || view.getUint16(14, true) !== 1 || bytes[16] !== 2
        || view.getUint16(17, true) !== 224 || view.getUint16(22, true) !== 9) {
        throw new Error('The floppy layout changed. Download the image to recover its files.');
    }
    const files = [];
    for (let entry = ROOT; entry < DATA; entry += 32) {
        if (!bytes[entry]) break;
        if (bytes[entry] === 0xe5 || bytes[entry + 11] & 0x18) continue;
        const stem = decoder.decode(bytes.subarray(entry, entry + 8)).trim();
        const ext = decoder.decode(bytes.subarray(entry + 8, entry + 11)).trim();
        const size = view.getUint32(entry + 28, true);
        if (size > CLUSTERS * SECTOR) continue;
        let cluster = view.getUint16(entry + 26, true);
        const content = new Uint8Array(size);
        const seen = new Set();
        let offset = 0;
        while (offset < size && cluster >= 2 && cluster < CLUSTERS + 2 && !seen.has(cluster)) {
            seen.add(cluster);
            const start = DATA + (cluster - 2) * SECTOR;
            const count = Math.min(SECTOR, size - offset);
            content.set(bytes.subarray(start, start + count), offset);
            offset += count;
            const next = view.getUint16(FAT + Math.floor(cluster * 1.5), true);
            cluster = cluster % 2 ? next >> 4 : next & 0xfff;
        }
        if (offset === size) files.push({ name: ext ? `${stem}.${ext}` : stem, content });
    }
    return files;
}
