import { diskStore } from './storage.js';

const blockSize = 128 * 1024;

export async function openPCemDisk(url, catalogPath) {
    const disk = new URL(new URL(url, location.href).searchParams.get('disk'), location.href).href;
    const identity = catalogPath ? new URL(catalogPath, location.href).href : disk;
    let key = `pcem-1a3c3de7:${identity}`;
    let release = () => {};
    if (navigator.locks) {
        await new Promise((resolve, reject) => {
            navigator.locks.request(key, { ifAvailable: true }, lock => {
                if (!lock) {
                    reject(new Error('This personal disk is already open in another tab.'));
                    return;
                }
                return new Promise(unlock => {
                    release = unlock;
                    resolve();
                });
            }).catch(reject);
        });
    } else {
        let tab = sessionStorage.getItem('pcem-storage-tab');
        if (!tab) {
            tab = crypto.randomUUID();
            sessionStorage.setItem('pcem-storage-tab', tab);
        }
        key += ':' + tab;
    }

    let blocks;
    try {
        blocks = await diskStore(key, 'readonly') || new Map();
    } catch (error) {
        release();
        throw error;
    }

    function restore(emu, id) {
        const entry = emu.browserDisks.get(id);
        entry.file = {
            slice(start, end) {
                return {
                    async arrayBuffer() {
                        const response = await fetch(disk, { headers: { Range: `bytes=${start}-${end - 1}` } });
                        if (response.status !== 206) throw new Error('The server did not return a disk range.');
                        const bytes = new Uint8Array(await response.arrayBuffer());
                        if (bytes.byteLength !== end - start) throw new Error('The disk range is incomplete.');
                        for (let i = Math.floor(start / blockSize); i * blockSize < end; i++) {
                            const block = blocks.get(i);
                            if (!block) continue;
                            const offset = i * blockSize;
                            const first = Math.max(offset, start);
                            bytes.set(block.subarray(first - offset, end - offset), first - start);
                        }
                        return bytes.buffer;
                    },
                };
            },
        };
    }

    return {
        disk, hasChanges: blocks.size > 0, release, restore,
        async save(emu, id) {
            if (id === null) return;
            const module = emu.Module;
            const size = module.ccall('wasm_diskio_get_size', 'number', ['number'], [id]);
            const count = module._wasm_diskio_nblocks(id);
            let changed = false;
            for (let index = 0; index < count; index++) {
                if (module._wasm_diskio_block_state(id, index) !== 2) continue;
                const ptr = module._wasm_diskio_block_ptr(id, index);
                if (!ptr) continue;
                const length = Math.min(blockSize, size - index * blockSize);
                blocks.set(index, module.HEAPU8.slice(ptr, ptr + length));
                changed = true;
            }
            if (changed) await diskStore(key, 'readwrite', blocks);
        },
    };
}
