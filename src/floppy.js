// Conventional DOS 1.44 MB FAT12 floppy with two FAT copies and 224 root entries.
const SECTOR = 512;
const FAT = SECTOR;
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

const standardSizes = [160, 180, 320, 360, 720, 1200, 1440, 2880].map(kilobytes => kilobytes * 1024);

export function isFloppySize(size) {
    return standardSizes.includes(size);
}

const formats = {
    160: [8, 1, 1, 64, 0xfe, 1],
    360: [9, 2, 2, 112, 0xfd, 2],
    720: [9, 2, 2, 112, 0xf9, 3],
    1200: [15, 2, 1, 224, 0xf9, 7],
    1440: [18, 2, 1, 224, 0xf0, 9],
};

function floppyLayout(size) {
    const format = Object.hasOwn(formats, size) && formats[size];
    if (!format) throw new Error('Choose a supported floppy size.');
    const [sectors, heads, sectorsPerCluster, rootEntries, media, fatSectors] = format;
    const fatSize = fatSectors * SECTOR;
    const root = FAT + fatSize * 2;
    const data = root + rootEntries * 32;
    const capacity = size * 1024;
    const clusterSize = sectorsPerCluster * SECTOR;
    const clusters = Math.floor((capacity - data) / clusterSize);
    return { sectors, heads, sectorsPerCluster, rootEntries, media, fatSectors,
        fatSize, root, data, capacity, clusterSize, clusters };
}

const transferLayout = floppyLayout(1440);

export async function transferFloppy(files, size = 1440) {
    const { sectors, heads, sectorsPerCluster, rootEntries, media, fatSectors,
        fatSize, root, data, capacity, clusterSize, clusters } = floppyLayout(size);
    if (files.length > rootEntries) throw new Error(`This floppy can hold up to ${rootEntries} files in its root directory.`);
    const bytes = new Uint8Array(capacity);
    const view = new DataView(bytes.buffer);
    bytes.set([0xeb, 0x3c, 0x90]);
    bytes.set(encoder.encode('INFINIPC'), 3);
    view.setUint16(11, SECTOR, true);
    bytes[13] = sectorsPerCluster;
    view.setUint16(14, 1, true);
    bytes[16] = 2;
    view.setUint16(17, rootEntries, true);
    view.setUint16(19, capacity / SECTOR, true);
    bytes[21] = media;
    view.setUint16(22, fatSectors, true);
    view.setUint16(24, sectors, true);
    view.setUint16(26, heads, true);
    bytes[38] = 0x29;
    bytes.set(encoder.encode('NO NAME    FAT12   '), 43);
    bytes.set([0xcd, 0x18, 0xeb, 0xfe], 62);
    bytes.set([0x55, 0xaa], 510);
    bytes.set([media, 0xff, 0xff], FAT);

    let cluster = 2;
    const names = new Set();
    for (const [index, file] of files.entries()) {
        const count = Math.ceil(file.size / clusterSize);
        if (cluster + count > clusters + 2) throw new Error('Files exceed the floppy’s capacity.');
        const name = name83(file.name);
        if (names.has(name)) throw new Error('Two files map to the same DOS name. Shorten or rename one.');
        names.add(name);
        const entry = root + index * 32;
        bytes.set(encoder.encode(name), entry);
        bytes[entry + 11] = 0x20;
        view.setUint16(entry + 24, 33, true);
        view.setUint16(entry + 26, count ? cluster : 0, true);
        view.setUint32(entry + 28, file.size, true);
        bytes.set(new Uint8Array(await file.arrayBuffer()), data + (cluster - 2) * clusterSize);
        for (let block = 0; block < count; block++, cluster++) {
            setFat(bytes, cluster, block === count - 1 ? 0xfff : cluster + 1);
        }
    }
    bytes.copyWithin(FAT + fatSize, FAT, FAT + fatSize);
    return bytes;
}

export function transferFiles(bytes) {
    const { root, data, capacity, clusters, rootEntries, fatSectors, sectorsPerCluster } = transferLayout;
    if (bytes.length !== capacity) throw new Error('Expected an Infinite PC transfer floppy.');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint16(11, true) !== SECTOR || bytes[13] !== sectorsPerCluster
        || view.getUint16(14, true) !== 1 || bytes[16] !== 2
        || view.getUint16(17, true) !== rootEntries || view.getUint16(22, true) !== fatSectors) {
        throw new Error('The floppy layout changed. Download the image to recover its files.');
    }
    const files = [];
    for (let entry = root; entry < data; entry += 32) {
        if (!bytes[entry]) break;
        if (bytes[entry] === 0xe5 || bytes[entry + 11] & 0x18) continue;
        const stem = decoder.decode(bytes.subarray(entry, entry + 8)).trim();
        const ext = decoder.decode(bytes.subarray(entry + 8, entry + 11)).trim();
        const size = view.getUint32(entry + 28, true);
        if (size > clusters * SECTOR) continue;
        let cluster = view.getUint16(entry + 26, true);
        const content = new Uint8Array(size);
        const seen = new Set();
        let offset = 0;
        while (offset < size && cluster >= 2 && cluster < clusters + 2 && !seen.has(cluster)) {
            seen.add(cluster);
            const start = data + (cluster - 2) * SECTOR;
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

// v86 matches 320 and 360 KB images to single-sided 80-track disks in a 3½-inch drive.
// PC disks of those sizes have 40 tracks on each of two sides.
export function useTwoSidedLayout(drive) {
    if (drive.max_track !== 80 || drive.max_head !== 1) return;
    drive.max_track = 40;
    drive.max_head = 2;
}

// A verify transfer checks a disk without touching memory. v86 copies the sectors anyway, to
// address 0, which overwrites the interrupt table when Windows 95 inspects a floppy.
export function skipVerifyTransfers(dma) {
    const transferBits = 0b1100;
    for (const name of ['do_read', 'do_write']) {
        const transfer = dma[name];
        dma[name] = function (buffer, start, length, channel, done) {
            if (!(this.channel_mode[channel] & transferBits)) return done(false);
            return transfer.call(this, buffer, start, length, channel, done);
        };
    }
}
