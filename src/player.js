import { diskActivity, onSoundAllowed } from './drive-audio.js';
import { attachMyFloppies } from './my-floppies.js';
import { V86 } from 'v86';
import wasm from '../node_modules/v86/build/v86.wasm?url';
import { diskStore, download, ideDisk, machineStates } from './storage.js';
import { isFloppySize, transferFiles, transferFloppy, skipVerifyTransfers, useTwoSidedLayout } from './floppy.js';
import { attachDriveControls, linkedMountOptions, mountSoftwareDisk } from './drive-controls.js';
import { cacheHostedReads, finishAfterCommand, readCompressedMedia, readDiskImage, readDiskRange } from './disk-reads.js';
import { cacheHostedCd } from './optical-reads.js';
import { connectBrowserLan } from './network.js';
import { attachMonitorMenu, fitDisplay, needsSmoothing, returnToCatalog, scaleMouseMotion, setScanlineRaster } from './monitor.js';
import { onCatalogReturn, warnBeforeUnload } from './workbench.js';
import { machineMediaCache, mediaUrl } from './media-url.js';
import { attachTouchMouse } from './touch-mouse.js';
import { attachGuestClipboard } from './guest-clipboard.js';
import { pasteCharset } from './paste-keys.js';
import { holdVerticalRetrace } from './vga-retrace.js';

const MIB = 1024 * 1024;
const BIOS_KEY_BUFFER = 0x41a;
const bootOrders = { fda: 0x231, cdrom: 0x213, hda: 0x132 };

function hasLegacyPixelAspect(canvas) {
    // CGA, EGA and VGA rasters with non-square pixels filled a 4:3 monitor.
    return [320, 360, 640, 720].includes(canvas.width) && [200, 350, 400].includes(canvas.height);
}

function localImage(file, drive) {
    if (!file.size || (drive === 'cdrom' ? file.size % 2048
        : drive === 'hda' ? file.size % 512 : !isFloppySize(file.size))) {
        throw new Error(drive === 'cdrom' ? 'Choose a raw ISO image.'
            : drive === 'hda' ? 'Choose a sector-aligned raw hard disk image.' : 'Choose a standard raw floppy image.');
    }
    return { buffer: file, async: drive === 'hda' || drive === 'cdrom' };
}

function foundImage(entry, resolve = mediaUrl) {
    if (!entry) return undefined;
    const url = entry.url?.startsWith('/media/objects/') && resolve(entry.url);
    if (!url) throw new Error('Invalid media catalog path.');
    return { url, size: entry.size, async: ['hda', 'cdrom'].includes(entry.drive) };
}

function warmDiskReads(disk, ranges, buffer) {
    if (!buffer || typeof disk?.cache_reads !== 'boolean' || !disk.handle_read || !Array.isArray(ranges)) return;
    let size = 0;
    for (const [start, length] of ranges) {
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || start < 0 || length <= 0
            || start % 256 || length % 256 || start + length > disk.byteLength) return;
        size += length;
    }
    if (size !== buffer.byteLength) return;
    const previous = disk.cache_reads;
    disk.cache_reads = true;
    try {
        let offset = 0;
        for (const [start, length] of ranges) {
            // v86 merges guest writes while populating its clean read cache.
            disk.handle_read(start, length, new Uint8Array(buffer, offset, length));
            offset += length;
        }
    } finally {
        disk.cache_reads = previous;
    }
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
            const chunk = await readDiskRange(foundImage(entry).url, start, end);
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

export function attachPlayer(root, exhibit, entries, blank, workbench, { installer, installerBase, libraryCD, cleanBoot, linkedMount }) {
    const form = root.querySelector('#boot-options');
    const powerButton = root.querySelector('[data-power]');
    const screen = root.querySelector('.guest-screen');
    const controls = root.querySelectorAll('[data-runtime]');
    const status = root.querySelector('[role=status]');
    const disk = diskActivity(root);
    const mediaCache = machineMediaCache(exhibit.id);
    const drives = attachDriveControls(root, entries, disk.mediaMovement);
    const resolveMedia = path => mediaCache.url(mediaUrl(path));
    const hostedImage = entry => foundImage(entry, resolveMedia);
    const defaultMaster = !installer && !cleanBoot && entries.find(item => item.drive === 'hda');
    const needsGuestShutdown = !installer && !cleanBoot && ['win95', 'win98se', 'winme'].includes(exhibit.id);
    // Checkpoints carry their RAM setting. Keep looking up saves under the original key after raising the default.
    const checkpointKeyFor = master => `v86-session-0.5.494:${exhibit.id}:${master.sha256}:${exhibit.checkpointKeyRam ?? exhibit.ram}:${exhibit.video}:${exhibit.cpuid ?? ''}`;
    const generationKey = `checkpoint-generation:${exhibit.id}`;
    const preferenceKey = `infinite-pc-save-states:${exhibit.id}`;
    let saveStates = true;
    let checkpointGeneration;
    function statesEnabled() {
        try { return localStorage.getItem(preferenceKey) !== 'off'; }
        catch { return saveStates; }
    }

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
    let starting = false;
    let checkpointKey;
    let sessionSettings;
    let mountedCD;
    let disconnectLan = () => {};
    const releases = [];
    const text = message => { status.textContent = message; };
    const update = enabled => controls.forEach(control => { control.disabled = !enabled; });
    const motion = scaleMouseMotion();
    async function captureScreen() {
        const image = emulator?.screen_make_screenshot();
        if (!image?.src) throw new Error('The guest has no screen to capture yet.');
        const display = screen.querySelector('canvas');
        if (display.offsetWidth && hasLegacyPixelAspect(display)) {
            await image.decode();
            const corrected = document.createElement('canvas');
            corrected.width = image.naturalWidth;
            corrected.height = corrected.width * 3 / 4;
            const context = corrected.getContext('2d');
            context.imageSmoothingEnabled = root.querySelector('.crt').dataset.scaling === 'smooth';
            context.drawImage(image, 0, 0, corrected.width, corrected.height);
            return (await fetch(corrected.toDataURL('image/png'))).blob();
        }
        return (await fetch(image.src)).blob();
    }
    const applyMonitorSettings = attachMonitorMenu(root, exhibit.id, {
        mediaCache,
        session: {
            supported: Boolean(defaultMaster),
            enabled: () => Boolean(defaultMaster) && statesEnabled(),
            setEnabled(enabled) {
                saveStates = enabled;
                try { localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); }
                catch { /* Keep the setting for the current page. */ }
            },
            hasStates: () => machineStates(exhibit.id),
            clearStates: () => machineStates(exhibit.id, true),
        },
        capture: captureScreen,
        sendKeys() {
            if (!emulator?.is_running()) throw new Error('Resume the PC before sending keys.');
            return emulator.keyboard_send_scancodes([0x1d, 0x38, 0xe0, 0x53, 0xe0, 0xd3, 0xb8, 0x9d]);
        },
        applyAudio(muted) {
            emulator?.speaker_adapter?.mixer?.set_volume(muted ? 0 : 1);
        },
        applyMouseSpeed: motion.setSpeed,
        disk,
    });

    function attachInput() {
        const mouse = emulator.mouse_adapter;
        const bus = mouse.bus;
        const send = bus.send.bind(bus);
        bus.send = (event, data, ...args) =>
            send(event, event === 'mouse-delta' ? motion.scale(...data) : data, ...args);

        attachTouchMouse(screen, {
            active: () => emulator?.is_running(),
            move(dx, dy, touch) {
                if (!mouse.absolute_mouse) {
                    bus.send('mouse-delta', [dx, -dy]);
                    return;
                }
                const display = [...screen.children].find(child => !child.classList.contains('crt-scanline-raster')
                    && getComputedStyle(child).display !== 'none');
                const box = (display || screen).getBoundingClientRect();
                send('mouse-absolute', [touch.clientX - box.left, touch.clientY - box.top, box.width, box.height]);
            },
            buttons(mask) { send('mouse-click', [Boolean(mask & 1), false, Boolean(mask & 2)]); },
        });

        let captured = false;
        screen.addEventListener('pointerdown', async event => {
            if (event.pointerType === 'touch') return;
            screen.focus();
            if (document.pointerLockElement === screen || event.button !== 0) return;
            if (mouse.absolute_mouse || !screen.requestPointerLock) {
                emulator.mouse_set_enabled(true);
                return;
            }
            if (!mouse.enabled) return;
            try {
                try {
                    await screen.requestPointerLock({ unadjustedMovement: true });
                } catch (error) {
                    if (error.name !== 'NotSupportedError') throw error;
                    await screen.requestPointerLock();
                }
            } catch {
                // Keep direct input available when the browser blocks capture.
                emulator.mouse_set_enabled(true);
                text('Mouse capture is unavailable in this browser.');
            }
        });
        document.addEventListener('pointerlockchange', () => {
            const locked = document.pointerLockElement === screen;
            if (locked === captured) return;
            captured = locked;
            emulator.mouse_set_enabled(locked);
            if (!locked) send('mouse-click', [false, false, false]);
            text(locked ? 'Mouse captured. Press Esc to release it.' : 'Mouse released. Click the screen to capture it again.');
        });
        screen.addEventListener('focus', () => emulator.keyboard_set_enabled(true));
        screen.addEventListener('blur', () => {
            if (document.pointerLockElement === screen) document.exitPointerLock();
            emulator.keyboard_set_enabled(false);
            emulator.mouse_set_enabled(false);
        });
    }

    const inTextMode = () => !emulator.v86.cpu.devices.vga.graphical_mode;
    attachGuestClipboard({
        surface: screen,
        keyboard: {
            running: () => Boolean(emulator?.is_running()),
            key(scan, down) {
                emulator.keyboard_send_scancodes([...scan > 0xff ? [scan >> 8] : [], scan & 0x7f | (down ? 0 : 0x80)]);
            },
            settled: () => !emulator.v86.cpu.devices.ps2.kbd_buffer.length,
            biosBuffer: () => emulator.read_memory(BIOS_KEY_BUFFER, 4),
            // DOS reads its keys through SeaBIOS, which has no Alt codes. Windows has a keyboard driver that does.
            enterCode: exhibit.family === 'DOS' && ((code, tail) => {
                const next = tail === 0x3c ? 0x1e : tail + 2;
                emulator.write_memory([code, 0], 0x400 + tail);
                emulator.write_memory([next, 0], BIOS_KEY_BUFFER + 2);
            }),
        },
        charset: () => pasteCharset(exhibit.family, inTextMode()),
        readScreen: () => inTextMode() ? emulator.screen_adapter.get_text_screen() : undefined,
        capture: captureScreen,
        say: text,
    });

    function serial(action) {
        const task = pending.then(() => closing ? undefined : action());
        pending = task.catch(error => text(error.message || String(error)));
        return task;
    }

    async function finish(suspend = false) {
        if (finishing || closing) return;
        if (!emulator) {
            location.assign('/');
            return;
        }
        finishing = true;
        const wasRunning = emulator.is_running();
        try {
            const canSuspend = suspend && sessionSettings && statesEnabled()
                && await diskStore(generationKey, 'readonly') === checkpointGeneration;
            if (suspend && !canSuspend && needsGuestShutdown && !confirm(
                'This session cannot be suspended. Cancel and use Start → Shut Down in Windows to avoid ScanDisk. Power off anyway?',
            )) {
                finishing = false;
                return;
            }
            if (suspend && persistentDisk && !originDisk && !confirm(
                'Leave and discard changes to the local disk image? To keep them, cancel and use Export hard disk under Personal storage.',
            )) {
                finishing = false;
                return;
            }
            if (wasRunning) await emulator.stop();
            let checkpoint;
            if (canSuspend) {
                text('Saving the running session…');
                const floppy = drive => {
                    const bytes = emulator[`get_disk_${drive}`]();
                    return bytes ? new Uint8Array(bytes) : undefined;
                };
                checkpoint = {
                    // IndexedDB stores Blobs separately from the serialized record.
                    state: new Blob([await emulator.save_state()]),
                    settings: sessionSettings,
                    fda: floppy('fda'),
                    fdb: floppy('fdb'),
                    cd: mountedCD,
                    savedFloppies: floppies.mountedIds(),
                    ...drives.snapshot(),
                };
            }
            await floppies.flush();
            if (key && persistentDisk?.get_state) {
                await diskStore(key, 'readwrite', persistentDisk.get_state());
            }
            if (savedKey && savedDrive) await diskStore(savedKey, 'readwrite', savedDrive.get_state());
            if (sessionSettings) {
                await diskStore(checkpointKey, 'readwrite', statesEnabled() ? checkpoint : undefined,
                    generationKey, checkpointGeneration);
            }
            returnToCatalog(root);
        } catch (error) {
            if (confirm('The browser could not save this session. Leave without saving?')) {
                returnToCatalog(root);
                return;
            }
            finishing = false;
            if (wasRunning && !emulator.is_running()) await emulator.run().catch(() => {});
            text(error.message || 'The browser could not save this session.');
        }
    }

    function displayMounted(drive, name, entry, movement) {
        drives.show(drive, { name, entry, movement, running: Boolean(emulator) });
    }

    function fit() {
        const display = [...screen.children].find(child => !child.classList.contains('crt-scanline-raster')
            && getComputedStyle(child).display !== 'none');
        if (!display) return;
        const edge = parseFloat(getComputedStyle(screen).paddingLeft) * 2;
        if (display instanceof HTMLCanvasElement) {
            if (!display.width || !display.height) return;
            const height = hasLegacyPixelAspect(display) ? display.width * 3 / 4 : display.height;
            const integer = root.querySelector('.crt').dataset.scaling === 'integer';
            const size = fitDisplay(display.width, height, screen.clientWidth - edge, screen.clientHeight - edge, integer);
            display.style.transform = '';
            display.toggleAttribute('data-fine', needsSmoothing(size.width, display.width));
            display.style.width = `${size.width}px`;
            display.style.height = `${size.height}px`;
            // VGA draws each line of its 200- and 240-line modes twice.
            const scans = display.height <= 240 ? 2 : 1;
            setScanlineRaster(screen, size.width, size.height, display.height * scans);
            return;
        }
        const width = display.offsetWidth;
        const height = display.offsetHeight;
        if (!width || !height) return;
        // VGA text filled a 4:3 monitor regardless of the DOM font's proportions.
        const size = fitDisplay(4, 3, screen.clientWidth - edge, screen.clientHeight - edge, false);
        display.style.transform = `scale(${size.width / width}, ${size.height / height})`;
        // In VGA text mode the renderer exposes character rows, not scanlines.
        const maxScanLine = emulator?.v86?.cpu?.devices?.vga?.max_scan_line;
        const characterHeight = maxScanLine === undefined ? 16 : (maxScanLine & 31) + 1;
        setScanlineRaster(screen, size.width, size.height, display.childElementCount * characterHeight);
    }

    const observer = new ResizeObserver(fit);
    const settingsObserver = new MutationObserver(fit);
    settingsObserver.observe(root.querySelector('.crt'), { attributes: true, attributeFilter: ['data-scaling'] });
    new MutationObserver(fit).observe(screen.querySelector('canvas'), { attributeFilter: ['width', 'height'] });
    observer.observe(screen);
    for (const child of screen.querySelectorAll(':scope > div, :scope > canvas:not(.crt-scanline-raster)')) observer.observe(child);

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

    onSoundAllowed(document, () => {
        disk.resumeSound();
        const context = emulator?.speaker_adapter?.audio_context;
        if (context?.state === 'suspended' && emulator.is_running()) context.resume().catch(() => {});
    });
    if (powerButton) {
        powerButton.addEventListener('click', () => form.requestSubmit());
        powerButton.disabled = false;
    }
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (starting || emulator) return;
        starting = true;
        screen.setAttribute('aria-busy', 'true');
        text('Starting virtual PC…');
        disk.prepareSound();
        serial(async () => {
            if (emulator) return;
            const selected = Object.fromEntries(new FormData(form));
            const master = !installer && entries.find(item =>
                item.drive === 'hda' && (!selected.systemDisk || item.sha256 === selected.systemDisk));
            const baseDisk = master || installerBase || blank[selected.disk || exhibit.disk];
            const hda = selected.hda?.size ? localImage(selected.hda, 'hda') : hostedImage(baseDisk);
            const shared = selected.savedHD ? workbench.savedHD : undefined;
            if (shared && !hda) throw new Error('Attach a primary hard disk to use Saved HD.');
            const hdb = foundImage(shared);
            savedKey = shared ? `saved-hd-v1:${shared.sha256}` : null;
            checkpointKey = !cleanBoot && master && !selected.hda?.size && !shared ? checkpointKeyFor(master) : undefined;
            if (powerButton) powerButton.disabled = true;
            originDisk = selected.hda?.size ? null : baseDisk;
            const diskIdentity = originDisk?.sha256;
            key = !cleanBoot && diskIdentity ? `v86-0.5.494:${exhibit.id}:${diskIdentity}` : null;
            let checkpoint;
            try {
                const saved = await restoreOverlay(key);
                const sharedOverlay = await restoreOverlay(savedKey);
                if (checkpointKey) {
                    checkpointGeneration = await diskStore(generationKey, 'readonly').catch(() => undefined);
                    if (!statesEnabled()) {
                        await diskStore(checkpointKey, 'readwrite', undefined, generationKey, checkpointGeneration).catch(() => {});
                    } else if (!selected.fda?.size && !selected.cdrom?.size && selected.boot === 'auto') {
                        checkpoint = await diskStore(checkpointKey, 'readonly', undefined, generationKey, checkpointGeneration)
                            .catch(() => undefined);
                    }
                }
                sessionSettings = checkpointKey ? checkpoint?.settings
                    ?? { ram: selected.ram || String(exhibit.ram), boot: selected.boot } : undefined;
                const attachInstallerMedia = !exhibit.desktopFirst || installer;
                const bootFloppy = attachInstallerMedia && entries.find(item => item.drive === 'fda');
                const floppy = checkpoint ? checkpoint.fda && { buffer: checkpoint.fda.buffer }
                    : selected.fda?.size ? localImage(selected.fda, 'fda')
                    : hostedImage(selected.boot === 'hda' ? undefined : bootFloppy);
                const mountLibrary = master?.dosDevices;
                const bundledCD = mountLibrary && !selected.hda?.size && selected.boot !== 'cdrom'
                    ? libraryCD : attachInstallerMedia && entries.find(item => item.drive === 'cdrom');
                const savedCD = checkpoint?.cd;
                const cd = checkpoint ? (savedCD?.url ? { ...savedCD, url: mediaCache.url(savedCD.url) } : savedCD)
                    : selected.cdrom?.size ? localImage(selected.cdrom, 'cdrom') : hostedImage(bundledCD);
                mountedCD = cd;
                if (!floppy && !cd && !selected.hda?.size && !master && !saved) {
                    throw new Error('Choose a bootable floppy, CD or hard disk image first.');
                }
                const order = selected.boot === 'auto'
                    ? (selected.fda?.size ? 'fda' : selected.cdrom?.size ? 'cdrom'
                        : saved || selected.hda?.size || master || installerBase ? 'hda' : floppy ? 'fda' : 'cdrom')
                    : selected.boot;
                const ram = Number(sessionSettings?.ram || selected.ram || exhibit.ram);
                const freshDefault = !saved && !checkpoint && !hdb && !floppy && !cd
                    && !selected.hda?.size && selected.boot === 'auto' && ram === exhibit.ram;
                const initialSnapshot = freshDefault && master?.startupState;
                if (initialSnapshot && exhibit.id === 'win2000') text('Loading the Windows 2000 desktop…');
                const stateBytes = initialSnapshot && readCompressedMedia(initialSnapshot, resolveMedia);
                const bootCache = !checkpoint && originDisk?.bootCache;
                const signInBytes = bootCache?.includesSignIn && readCompressedMedia(bootCache.url, resolveMedia);
                const startupState = await stateBytes || undefined;
                const bootBytes = signInBytes || (!startupState && bootCache && readCompressedMedia(bootCache.url, resolveMedia));
                const modem = exhibit.family === 'DOS' && originDisk?.network === 'mtcp' ? {
                    uart: 0,
                    phonebook: { 1: 'wss://bbs.bottomlessabyss.net/websocket' },
                } : undefined;
                // v86 types a drive from its first disk, and a 360 KB drive cannot read 1.44 MB disks.
                // A drive that starts empty is a 1.44 MB one, so the first disk goes in before power-on.
                const firstFloppy = !checkpoint && (floppy?.url
                    ? { buffer: await readDiskImage(floppy.url, bootFloppy) } : floppy);
                emulator = new V86({
                    wasm_path: wasm,
                    bios: { url: '/runtime/seabios.bin' },
                    vga_bios: { url: '/runtime/vgabios.bin' },
                    hda,
                    hdb,
                    fda: firstFloppy ? undefined : floppy,
                    fdb: checkpoint?.fdb && { buffer: checkpoint.fdb.buffer },
                    cdrom: cd,
                    initial_state: startupState && { buffer: startupState },
                    memory_size: ram * MIB,
                    vga_memory_size: exhibit.video * MIB,
                    screen_container: screen,
                    boot_order: bootOrders[order],
                    acpi: false,
                    cpuid_level: exhibit.cpuid,
                    modem,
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
                skipVerifyTransfers(emulator.v86.cpu.devices.dma);
                holdVerticalRetrace(emulator.v86.cpu);
                if (firstFloppy) await insertFloppy('fda', firstFloppy);
                persistentDisk = ideDisk(emulator);
                cacheHostedReads(persistentDisk, hda, true);
                finishAfterCommand(persistentDisk);
                emulator.add_listener('screen-set-size', fit);
                applyMonitorSettings();
                if (saved?.[0]?.length && persistentDisk?.set_state) persistentDisk.set_state(saved);
                else if (!startupState && originDisk?.startupDiskBlocks && persistentDisk?.set_state) {
                    const blocks = originDisk.startupDiskBlocks.map(([index, hex]) =>
                        [index, Uint8Array.from(hex.match(/../g), byte => Number.parseInt(byte, 16))]);
                    persistentDisk.set_state([blocks]);
                }
                if (bootCache) warmDiskReads(persistentDisk, bootCache.ranges, await bootBytes);
                savedDrive = hdb ? ideDisk(emulator, 'slave') : undefined;
                cacheHostedReads(savedDrive, hdb, true);
                finishAfterCommand(savedDrive);
                if (sharedOverlay && savedDrive?.set_state) savedDrive.set_state(sharedOverlay);
                if (checkpoint) {
                    text('Resuming saved session…');
                    const state = checkpoint.state instanceof Blob ? await checkpoint.state.arrayBuffer() : checkpoint.state;
                    await emulator.restore_state(state);
                    if (modem) emulator.serial_set_carrier_detect(modem.uart, false);
                }
                cacheHostedCd(emulator, cd);
                emulator.keyboard_set_enabled(false);
                emulator.mouse_set_enabled(false);
                const devices = emulator.v86?.cpu?.devices;
                for (const event of ['ide-read-end', 'ide-write-end']) {
                    emulator.add_listener(event, ([channel]) => {
                        if (channel === 0) disk.pulse();
                        else if (event === 'ide-read-end' && channel === devices?.cdrom?.channel_nr) disk.pulse('optical');
                    });
                }
                // v86 has IDE bus events. Its pinned FDC exposes command descriptors for floppy activity.
                const fdc = devices?.fdc;
                for (const command of new Set(fdc?.cmd_table)) {
                    if (!command || !['READ', 'WRITE', 'SEEK', 'RECALIBRATE', 'FORMAT TRACK'].includes(command.name)) continue;
                    const handler = command.handler;
                    command.handler = function (args) {
                        if (this.drives[args[0] & 1]?.buffer) disk.pulse('floppy');
                        return handler.call(this, args);
                    };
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
                disconnectLan = connectBrowserLan(emulator.bus);
                await emulator.run();
                attachInput();
                root.querySelector('[data-mounted="cdrom"]').parentElement.querySelector('[data-drive-label]').textContent =
                    originDisk?.dosDevices ? 'CD-ROM (E:)' : 'CD-ROM';
                if (checkpoint) {
                    drives.restore(checkpoint);
                    for (const [drive, id] of Object.entries(checkpoint.savedFloppies ?? {})) {
                        if (await floppies.resume(drive, id)) continue;
                        const { name } = drives.mounted(drive);
                        displayMounted(drive, `${name} (session copy, not saved to My Floppies)`);
                    }
                } else {
                    displayMounted('fda', selected.fda?.size ? selected.fda.name : floppy && bootFloppy?.name,
                        !selected.fda?.size && floppy ? bootFloppy : undefined);
                    displayMounted('cdrom', selected.cdrom?.size ? selected.cdrom.name : bundledCD?.name,
                        !selected.cdrom?.size ? bundledCD : undefined);
                }
                root.querySelector('.power').classList.add('lit');
                form.querySelector('fieldset').disabled = true;
                if (powerButton) {
                    powerButton.disabled = false;
                    powerButton.setAttribute('aria-label', 'Power controls');
                }
                form.closest('.drawer').open = false;
                update(true);
                for (const control of root.querySelectorAll('[data-action="save"], [data-action="reset"]')) {
                    control.disabled = !key;
                }
                floppies.refresh();
                for (const control of root.querySelectorAll('[data-saved-hd]')) control.disabled = !savedDrive;
                const savedStatus = root.querySelector('[data-saved-status]');
                if (savedStatus && savedDrive) {
                    savedStatus.textContent = sharedOverlay ? 'Saved HD restored and mounted.' : 'Saved HD mounted.';
                }
                const running = cleanBoot ? 'Temporary clean copy running. C: changes are discarded when you leave.'
                    : checkpoint ? 'Session resumed.' : saved?.[0]?.length ? 'Personal disk restored.' : 'PC running.';
                const input = matchMedia('(pointer: coarse)').matches ? 'Swipe to move the mouse. Tap to click or hold for a right-click.'
                    : 'Click the screen to use the keyboard.';
                text(`${running} ${input}`);
                fit();
                if (linkedMount) serial(() => mountSoftwareDisk(linkedMount, entries, mountCatalogDisk,
                    checkpoint ? linkedMountOptions.resumed : linkedMountOptions.fresh));
            } catch (error) {
                disconnectLan();
                await emulator?.destroy().catch(() => {});
                emulator = undefined;
                releaseLocks();
                if (powerButton) powerButton.disabled = false;
                if (checkpoint) {
                    await diskStore(checkpointKey, 'readwrite', undefined, generationKey, checkpointGeneration).catch(() => {});
                    throw new Error('The saved session could not resume. Power on to start from the personal disk.');
                }
                throw error;
            }
        }).catch(() => {}).finally(() => {
            screen.removeAttribute('aria-busy');
            starting = false;
        });
    });

    async function insertFloppy(drive, image) {
        await emulator[`set_${drive}`](image);
        useTwoSidedLayout(emulator.v86.cpu.devices.fdc.drives[drive === 'fda' ? 0 : 1]);
    }

    // v86 empties the drive when the guest ejects its CD, for example from Explorer, but sends no event.
    setInterval(() => {
        const drive = emulator?.v86?.cpu?.devices?.cdrom;
        if (!drives.mounted('cdrom') || !drive || drive.has_disk()) return;
        mountedCD = undefined;
        displayMounted('cdrom', undefined, undefined, true);
        text('CD ejected by the guest.');
    }, 500);

    async function insertDisk(drive, image, name, entry) {
        await floppies.detach(drive, { movement: true });
        if (drive === 'cdrom') await emulator.set_cdrom(image);
        else await insertFloppy(drive, image);
        if (drive === 'cdrom') {
            cacheHostedCd(emulator, image);
            mountedCD = image;
        }
        displayMounted(drive, name, entry, true);
        if (drive === 'fdb') root.querySelector('.transfer-files').replaceChildren();
        text(`${name} mounted.`);
    }

    async function mount(drive, image, name) {
        if (drives.approveMount(drive, name) === 'insert') await insertDisk(drive, image, name);
    }

    async function mountCatalogDisk(drive, entry, { onInsert, ...options } = {}) {
        const decision = drives.approveMount(drive, entry.name, { entry, ...options });
        if (decision !== 'insert') return decision;
        onInsert?.();
        const hosted = hostedImage(entry);
        const image = drive === 'cdrom' ? hosted : { buffer: await readDiskImage(hosted.url, entry) };
        await insertDisk(drive, image, entry.name, entry);
    }

    const floppies = attachMyFloppies(root, exhibit, {
        approveMount: drives.approveMount,
        insert: (drive, id, bytes, name) => insertDisk(drive, { buffer: bytes.buffer }, name),
        read: drive => emulator[`get_disk_${drive}`]().slice(),
        eject(drive) {
            const bytes = emulator[`get_disk_${drive}`]().slice();
            emulator[`eject_${drive}`]();
            return bytes;
        },
        show: displayMounted,
        running: () => Boolean(emulator),
        run: serial,
    });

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
                await mount('cdrom', hostedImage(libraryCD), libraryCD.name);
            } else if (command === 'save-shared') {
                if (!savedDrive || !savedKey) throw new Error('Enable Saved HD before powering on this PC.');
                await diskStore(savedKey, 'readwrite', savedDrive.get_state());
                text('Saved HD stored in this browser.');
            } else if (command === 'export-shared') {
                if (!savedDrive) throw new Error('Saved HD is empty.');
                await exportRemoteDisk(workbench.savedHD, savedDrive.get_state()[0], 'saved-hd.img');
            } else if (command === 'mount') {
                const entry = entries[Number(action.dataset.index)];
                await mountCatalogDisk(entry.drive, entry);
            } else if (command === 'mount-software' || command === 'mount-software-next') {
                await mountSoftwareDisk(action, entries, mountCatalogDisk);
            } else if (command === 'eject') {
                await floppies.detach(drive, { movement: true });
                emulator[`eject_${drive}`]();
                if (drive === 'cdrom') mountedCD = undefined;
                displayMounted(drive, undefined, undefined, true);
                if (drive === 'fdb') root.querySelector('.transfer-files').replaceChildren();
                text('Media ejected.');
            } else if (command === 'restart') {
                if (needsGuestShutdown && !confirm('Use Start → Shut Down → Restart in Windows for a clean restart. Force a reset now?')) return;
                if (sessionSettings) await diskStore(checkpointKey, 'readwrite');
                emulator.restart();
                if (!emulator.is_running()) await emulator.run();
                root.querySelector('[data-action=pause]').textContent = 'Pause';
                text('Restarting PC…');
            } else if (command === 'stop') {
                if (needsGuestShutdown && !confirm('Use Start → Shut Down in Windows to avoid ScanDisk. Force power off now?')) return;
                if (originDisk || !persistentDisk || confirm('Power off and discard changes to the local disk image?')) {
                    root.dispatchEvent(new Event('power-switch-off'));
                    await finish();
                }
            } else if (command === 'pause') {
                if (emulator.is_running()) {
                    pausing = true;
                    try { await emulator.stop(); }
                    finally { pausing = false; }
                } else await emulator.run();
                const running = emulator.is_running();
                action.textContent = running ? 'Pause' : 'Resume';
                text(running ? 'PC running.' : 'PC paused.');
            } else if (command === 'save') {
                if (!key || !persistentDisk?.get_state) throw new Error('This session has no browser-managed disk. Export your disk instead.');
                await diskStore(key, 'readwrite', persistentDisk.get_state());
                text('Personal disk saved in this browser.');
            } else if (command === 'reset') {
                if (!key) throw new Error('This session has no browser-managed disk.');
                if (!confirm('Discard the saved personal disk and reload this exhibit?')) return;
                await floppies.flush();
                await diskStore(key, 'readwrite');
                if (sessionSettings) await diskStore(checkpointKey, 'readwrite');
                finishing = true;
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

    onCatalogReturn(root, () => Boolean(emulator), () => serial(() => finish(true)));
    warnBeforeUnload(() => emulator && !finishing);
    if (linkedMount) form.requestSubmit();
    else if (defaultMaster && statesEnabled()) {
        diskStore(checkpointKeyFor(defaultMaster), 'readonly').then(checkpoint => {
            if (!checkpoint || !statesEnabled() || starting || emulator || closing) return;
            form.requestSubmit();
        }).catch(() => {});
    }

    addEventListener('pageshow', event => {
        if (event.persisted) location.reload();
    });
    addEventListener('pagehide', () => {
        closing = true;
        observer.disconnect();
        settingsObserver.disconnect();
        disk.stop();
        disconnectLan();
        emulator?.destroy().catch(() => {});
        releaseLocks();
    }, { once: true });
}
