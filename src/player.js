import { V86 } from 'v86';
import wasm from '../node_modules/v86/build/v86.wasm?url';
import { diskStore, download, ideDisk } from './storage.js';
import { transferFiles, transferFloppy } from './floppy.js';
import { diskLight, returnToCatalog } from './monitor.js';

const MIB = 1024 * 1024;
const bootOrders = { fda: 0x231, cdrom: 0x213, hda: 0x132 };
const floppySizes = new Set([160, 180, 320, 360, 720, 1200, 1440, 2880].map(kb => kb * 1024));

function localImage(file, drive) {
    if (!file.size || (drive === 'cdrom' ? file.size % 2048
        : drive === 'hda' ? file.size % 512 : !floppySizes.has(file.size))) {
        throw new Error(drive === 'cdrom' ? 'Choose a raw ISO image.'
            : drive === 'hda' ? 'Choose a sector-aligned raw hard disk image.' : 'Choose a standard raw floppy image.');
    }
    return { buffer: file, async: drive === 'hda' || drive === 'cdrom' };
}

function foundImage(entry) {
    if (!entry) return undefined;
    if (!/^\/media\/objects\/[a-z0-9.-]+$/.test(entry.url)) throw new Error('Invalid media catalog path.');
    return { url: entry.url, size: entry.size, async: ['hda', 'cdrom'].includes(entry.drive) };
}

async function mediaBuffer(entry) {
    const response = await fetch(foundImage(entry).url);
    if (!response.ok) throw new Error(`Could not load ${entry.name}.`);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== entry.size) throw new Error(`Incorrect image size for ${entry.name}.`);
    return buffer;
}

async function exportRemoteDisk(entry, blocks, file = 'personal-disk.img') {
    const chunkSize = 4 * MIB;
    const writer = window.showSaveFilePicker
        ? await (await window.showSaveFilePicker({ suggestedName: file })).createWritable()
        : null;
    if (!writer && entry.size > 1024 * MIB) {
        throw new Error('Use a browser with direct file saving to export a disk larger than 1 GiB.');
    }
    const parts = [];
    const sorted = blocks.toSorted(([a], [b]) => a - b);
    let nextBlock = 0;
    try {
        for (let start = 0; start < entry.size; start += chunkSize) {
            const end = Math.min(start + chunkSize, entry.size);
            const response = await fetch(foundImage(entry).url, {
                headers: { Range: `bytes=${start}-${end - 1}` },
            });
            if (response.status !== 206) throw new Error('The server did not return a disk range.');
            const chunk = new Uint8Array(await response.arrayBuffer());
            if (chunk.length !== end - start) throw new Error('The disk range is incomplete.');
            while (nextBlock < sorted.length && sorted[nextBlock][0] * 256 < end) {
                const [index, block] = sorted[nextBlock++];
                chunk.set(block, index * 256 - start);
            }
            if (writer) await writer.write(chunk);
            else parts.push(chunk);
        }
        if (writer) await writer.close();
        else download(new Blob(parts), file);
    } catch (error) {
        if (writer) await writer.abort().catch(() => {});
        throw error;
    }
}

export function attachPlayer(root, exhibit, entries, blank, workbench) {
    const form = root.querySelector('#boot-options');
    const powerButton = root.querySelector('.monitor-power');
    const screen = root.querySelector('.guest-screen');
    const controls = root.querySelectorAll('[data-runtime]');
    const status = root.querySelector('[role=status]');
    const activity = diskLight(root);
    let emulator;
    let key;
    let persistentDisk;
    let savedDrive;
    let savedKey;
    let pending = Promise.resolve();
    let closing = false;
    let originDisk;
    let pausing = false;
    let finishing = false;
    const releases = [];
    const text = message => { status.textContent = message; };
    const update = enabled => controls.forEach(control => { control.disabled = !enabled; });

    function serial(action) {
        pending = pending.then(() => closing ? undefined : action())
            .catch(error => text(error.message || String(error)));
    }

    async function finish() {
        if (finishing || closing) return;
        finishing = true;
        try {
            if (emulator.is_running()) await emulator.stop();
            if (key && persistentDisk?.get_state) {
                await diskStore(key, 'readwrite', persistentDisk.get_state());
            }
            if (savedKey && savedDrive) await diskStore(savedKey, 'readwrite', savedDrive.get_state());
            returnToCatalog(root);
        } catch (error) {
            finishing = false;
            text(error.message || 'The browser could not save this session.');
        }
    }

    function displayMounted(drive, name) {
        root.querySelector(`[data-mounted="${drive}"]`).textContent = name || 'Empty';
    }

    function fit() {
        const display = [...screen.children].find(child => getComputedStyle(child).display !== 'none');
        if (!display) return;
        const edge = parseFloat(getComputedStyle(screen).paddingLeft) * 2;
        const scale = Math.min((screen.clientWidth - edge) / display.offsetWidth,
            (screen.clientHeight - edge) / display.offsetHeight);
        if (Number.isFinite(scale) && scale > 0) display.style.transform = `scale(${scale})`;
    }

    const observer = new ResizeObserver(fit);
    observer.observe(screen);
    for (const child of screen.children) observer.observe(child);

    async function takeLock(diskKey) {
        if (!navigator.locks) return;
        await new Promise((resolve, reject) => {
            navigator.locks.request(diskKey, { ifAvailable: true }, lock => {
                if (!lock) {
                    reject(new Error('This personal disk is already open in another tab.'));
                    return;
                }
                resolve();
                return new Promise(release => releases.push(release));
            }).catch(reject);
        });
    }

    async function restoreOverlay(diskKey) {
        if (!diskKey) return undefined;
        await takeLock(diskKey);
        return diskStore(diskKey, 'readonly').catch(() => undefined);
    }

    function releaseLocks() {
        for (const release of releases.splice(0)) release();
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        serial(async () => {
            if (emulator) return;
            const selected = Object.fromEntries(new FormData(form));
            const master = entries.find(item => item.drive === 'hda');
            const hda = selected.hda?.size ? localImage(selected.hda, 'hda')
                : foundImage(master || blank[selected.disk || exhibit.disk]);
            const shared = selected.savedHD ? workbench.savedHD : undefined;
            if (shared && !hda) throw new Error('Attach a primary hard disk to use Saved HD.');
            const hdb = foundImage(shared);
            savedKey = shared ? `saved-hd-v1:${shared.sha256}` : null;
            const bootFloppy = entries.find(item => item.drive === 'fda');
            const floppy = selected.fda?.size ? localImage(selected.fda, 'fda')
                : foundImage(selected.boot === 'hda' ? undefined : bootFloppy);
            const bundledCD = entries.find(item => item.drive === 'cdrom');
            const cd = selected.cdrom?.size ? localImage(selected.cdrom, 'cdrom') : foundImage(bundledCD);
            powerButton.disabled = true;
            text('Starting virtual PC…');
            originDisk = selected.hda?.size ? null : master || blank[selected.disk || exhibit.disk];
            const diskIdentity = originDisk?.sha256;
            key = diskIdentity ? `v86-0.5.494:${exhibit.id}:${diskIdentity}` : null;
            try {
                const saved = await restoreOverlay(key);
                const sharedOverlay = await restoreOverlay(savedKey);
                if (!floppy && !cd && !selected.hda?.size && !master && !saved) {
                    throw new Error('Choose a bootable floppy, CD or hard disk image first.');
                }
                const order = selected.boot === 'auto'
                    ? (selected.fda?.size ? 'fda' : selected.cdrom?.size ? 'cdrom'
                        : saved || selected.hda?.size || master ? 'hda' : floppy ? 'fda' : 'cdrom')
                    : selected.boot;
                emulator = new V86({
                    wasm_path: wasm,
                    bios: { url: '/runtime/seabios.bin' },
                    vga_bios: { url: '/runtime/vgabios.bin' },
                    hda,
                    hdb,
                    fda: floppy,
                    cdrom: cd,
                    memory_size: Number(selected.ram || exhibit.ram) * MIB,
                    vga_memory_size: exhibit.video * MIB,
                    screen_container: screen,
                    boot_order: bootOrders[order],
                    acpi: false,
                    cpuid_level: exhibit.cpuid,
                    autostart: false,
                    disable_mouse: false,
                });
                await new Promise((resolve, reject) => {
                    const deadline = setTimeout(() => reject(new Error('The emulator did not start. Check the firmware and media.')), 30_000);
                    emulator.add_listener('emulator-ready', () => { clearTimeout(deadline); resolve(); });
                    emulator.add_listener('download-error', event => {
                        clearTimeout(deadline);
                        reject(new Error(`Could not load ${event.file_name || 'emulator assets'}.`));
                    });
                });
                persistentDisk = ideDisk(emulator);
                if (saved && persistentDisk?.set_state) persistentDisk.set_state(saved);
                savedDrive = hdb ? ideDisk(emulator, 'slave') : undefined;
                if (sharedOverlay && savedDrive?.set_state) savedDrive.set_state(sharedOverlay);
                emulator.keyboard_set_enabled(false);
                emulator.mouse_set_enabled(false);
                for (const event of ['ide-read-end', 'ide-write-end']) {
                    emulator.add_listener(event, ([channel]) => {
                        if (channel === 0) activity();
                    });
                }
                emulator.add_listener('emulator-stopped', () => {
                    if (!pausing && !finishing && !closing) serial(finish);
                });
                const ports = emulator.v86?.cpu?.io?.ports;
                if (ports) {
                    for (const port of [0x604, 0xb004]) {
                        const original = ports[port].write16;
                        ports[port].write16 = function (value) {
                            if (value === 0x2000) serial(finish);
                            else return original.call(this, value);
                        };
                    }
                    // The older Bochs-style APM path emits this byte sequence.
                    const apm = ports[0x8900];
                    const original = apm.write8;
                    const request = 'Shutdown';
                    let offset = 0;
                    apm.write8 = function (value) {
                        offset = value === request.charCodeAt(offset) ? offset + 1 : 0;
                        if (offset === request.length) serial(finish);
                        else return original.call(this, value);
                    };
                }
                await emulator.run();
                screen.addEventListener('pointerdown', () => screen.focus());
                screen.addEventListener('focus', () => {
                    emulator?.keyboard_set_enabled(true);
                    emulator?.mouse_set_enabled(true);
                });
                screen.addEventListener('blur', () => {
                    emulator?.keyboard_set_enabled(false);
                    emulator?.mouse_set_enabled(false);
                });
                displayMounted('fda', selected.fda?.size ? selected.fda.name : floppy && bootFloppy?.name);
                displayMounted('cdrom', selected.cdrom?.size ? selected.cdrom.name : bundledCD?.name);
                root.querySelector('.power').classList.add('lit');
                form.querySelector('fieldset').disabled = true;
                powerButton.textContent = 'Powered on';
                form.closest('.drawer').open = false;
                update(true);
                for (const control of root.querySelectorAll('[data-saved-hd]')) control.disabled = !savedDrive;
                const savedStatus = root.querySelector('[data-saved-status]');
                if (savedStatus && savedDrive) {
                    savedStatus.textContent = sharedOverlay ? 'Saved HD restored and mounted.' : 'Saved HD mounted.';
                }
                text(saved ? 'Personal disk restored. Click the screen to use the PC.' : 'PC running. Click the screen to use the keyboard.');
                fit();
            } catch (error) {
                await emulator?.destroy().catch(() => {});
                emulator = undefined;
                releaseLocks();
                powerButton.disabled = false;
                throw error;
            }
        });
    });

    async function mount(drive, image, name) {
        await emulator[`set_${drive}`](image);
        displayMounted(drive, name);
        if (drive === 'fdb') root.querySelector('.transfer-files').replaceChildren();
        text(`${name} mounted.`);
    }

    root.addEventListener('change', event => {
        const input = event.target;
        if (input.dataset.mount && input.files[0]) {
            const file = input.files[0];
            input.value = '';
            serial(() => mount(input.dataset.mount, localImage(file, input.dataset.mount), file.name));
        }
        if (input.matches('[data-transfer]')) {
            const files = [...input.files];
            input.value = '';
            serial(async () => {
                const data = await transferFloppy(files);
                await mount('fdb', { buffer: data.buffer }, 'Transfer floppy');
            });
        }
    });

    root.addEventListener('click', event => {
        const action = event.target.closest('[data-action]');
        if (!action) return;
        serial(async () => {
            const drive = action.dataset.drive;
            const command = action.dataset.action;
            if (command === 'library') {
                await mount('cdrom', foundImage(workbench.libraryCD), workbench.libraryCD.name);
            } else if (command === 'save-shared') {
                if (!savedDrive || !savedKey) throw new Error('Enable Saved HD before powering on this PC.');
                await diskStore(savedKey, 'readwrite', savedDrive.get_state());
                text('Saved HD stored in this browser.');
            } else if (command === 'export-shared') {
                if (!savedDrive) throw new Error('Saved HD is empty.');
                await exportRemoteDisk(workbench.savedHD, savedDrive.get_state()[0], 'saved-hd.img');
            } else if (command === 'fullscreen') {
                await root.querySelector('.crt').requestFullscreen();
            } else if (command === 'mount') {
                const entry = entries[Number(action.dataset.index)];
                const image = entry.drive === 'cdrom' ? foundImage(entry) : { buffer: await mediaBuffer(entry) };
                await mount(entry.drive, image, entry.name);
            } else if (command === 'eject') {
                emulator[`eject_${drive}`]();
                displayMounted(drive);
                if (drive === 'fdb') root.querySelector('.transfer-files').replaceChildren();
                text('Media ejected.');
            } else if (command === 'restart') {
                emulator.restart();
                text('Restarting PC…');
            } else if (command === 'stop') {
                if (originDisk || !persistentDisk || confirm('Power off and discard changes to the local disk image?')) await finish();
            } else if (command === 'pause') {
                if (emulator.is_running()) {
                    pausing = true;
                    try { await emulator.stop(); }
                    finally { pausing = false; }
                } else await emulator.run();
                action.textContent = emulator.is_running() ? 'Pause' : 'Resume';
            } else if (command === 'save') {
                if (!key || !persistentDisk?.get_state) throw new Error('This session has no browser-managed disk. Export your disk instead.');
                await diskStore(key, 'readwrite', persistentDisk.get_state());
                text('Personal disk saved in this browser.');
            } else if (command === 'reset') {
                if (!key) throw new Error('This session has no browser-managed disk.');
                if (!confirm('Discard the saved personal disk and reload this exhibit?')) return;
                await diskStore(key, 'readwrite');
                location.reload();
            } else if (command === 'export-hd') {
                if (!persistentDisk) throw new Error('No hard disk is attached.');
                if (persistentDisk.get_as_file) {
                    download(persistentDisk.get_as_file('personal-disk.img'), 'personal-disk.img');
                } else {
                    if (!originDisk) throw new Error('This hard disk cannot be exported.');
                    await exportRemoteDisk(originDisk, persistentDisk.get_state()[0]);
                }
            } else if (command === 'export') {
                const bytes = emulator[`get_disk_${drive}`]();
                if (!bytes) throw new Error('No floppy is mounted.');
                download(new Blob([bytes]), `${drive}.img`);
            } else if (command === 'files') {
                const bytes = emulator.get_disk_fdb();
                if (!bytes) throw new Error('No floppy is mounted in B:.');
                const list = root.querySelector('.transfer-files');
                const buttons = transferFiles(bytes).map(file => {
                    const button = document.createElement('button');
                    button.textContent = file.name;
                    button.addEventListener('click', () => download(new Blob([file.content]), file.name));
                    return button;
                });
                list.replaceChildren(...(buttons.length ? buttons : ['The transfer floppy is empty.']));
            }
        });
    });

    addEventListener('pageshow', event => {
        if (event.persisted) location.reload();
    });
    addEventListener('pagehide', () => {
        closing = true;
        observer.disconnect();
        emulator?.destroy().catch(() => {});
        releaseLocks();
    }, { once: true });
}
