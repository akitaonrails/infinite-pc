import { diskActivity, onSoundAllowed } from './drive-audio.js';
import { attachMyFloppies } from './my-floppies.js';
import screenStyles from './pcem-screen.css?inline';
import { attachMonitorMenu, fitDisplay, needsSmoothing, os2ShutdownScreen, returnToCatalog, scaleMouseMotion, setScanlineRaster } from './monitor.js';
import { openPCemDisk } from './pcem-disk.js';
import { attachDriveControls, linkedMountOptions, mountSoftwareDisk } from './drive-controls.js';
import { isIsoImage, readDiskImage } from './disk-reads.js';
import { isFloppySize } from './floppy.js';
import { reportSkippedChanges, retryChange } from './pcem-media.js';
import { onCatalogReturn, warnBeforeUnload } from './workbench.js';
import { machineMediaCache, mediaUrl } from './media-url.js';
import { attachTouchMouse } from './touch-mouse.js';
import { attachGuestClipboard } from './guest-clipboard.js';
import { pasteCharset } from './paste-keys.js';
import { pcemKeyboard, readTextScreen } from './pcem-guest.js';

// PCem also reads the extended DMF and XDF disks of late Microsoft and IBM software.
const extendedFloppySizes = [1720320, 1763328, 1884160];

// PCem reports nothing when it rejects an image, so check a local file before it replaces the disk in the drive.
async function checkLocalImage(drive, file) {
    if (drive === 'cdrom') {
        if (/\.iso$/i.test(file.name) && !await isIsoImage(file)) throw new Error('Choose a raw ISO image.');
    } else if (!isFloppySize(file.size) && !extendedFloppySizes.includes(file.size)) {
        throw new Error('Choose a standard raw floppy image.');
    }
}

// A period BIOS tries to start from a floppy or CD it finds, so a linked disk waits until the installed system
// writes to its hard disk. A saved disk may hold no new blocks for a long time, which the limit covers.
const LINKED_MOUNT_LIMIT = 120_000;

// The standalone PCem UI stays available. In an exhibit, its engine runs
// in a same-origin frame and the exhibit owns the visible controls.
export function attachPCem(root, exhibit, config, entries, linkedMount) {
    const screen = root.querySelector('.pcem-screen');
    const power = root.querySelector('[data-power]');
    const lamp = root.querySelector('.power');
    const status = root.querySelector('[role=status]');
    const controls = [...root.querySelectorAll('[data-runtime]')];
    const disk = diskActivity(root);
    const mediaCache = machineMediaCache(exhibit.id);
    const drives = attachDriveControls(root, entries, disk.mediaMovement);
    let frame;
    let pc;
    let personalDisk;
    let finishing = false;
    let pending = Promise.resolve();
    const motion = scaleMouseMotion();
    async function captureScreen() {
        const canvas = frame?.contentDocument?.getElementById('screen');
        if (!canvas?.width || !canvas.height) throw new Error('The guest has no screen to capture yet.');
        return new Promise((resolve, reject) => canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error('Could not capture the guest screen.'));
        }, 'image/png'));
    }
    const applyMonitorSettings = attachMonitorMenu(root, exhibit.id, {
        capture: captureScreen,
        async sendKeys() {
            if (pc?.emu.state() !== 1) throw new Error('Resume the PC before sending keys.');
            // PCem uses bit 7 for extended keys. The PC and XT use keypad Delete.
            const del = ['pcdos-100', 'pcdos-200', 'msdos-4-beta'].includes(exhibit.id) ? 0x53 : 0xd3;
            const module = pc.emu.Module;
            module.keyEvent(0x1d, true);
            module.keyEvent(0x38, true);
            // The emulation thread polls key state, so each press must outlast a poll.
            await new Promise(resolve => setTimeout(resolve, 40));
            module.keyEvent(del, true);
            await new Promise(resolve => setTimeout(resolve, 120));
            module.keyEvent(del, false);
            module.keyEvent(0x38, false);
            module.keyEvent(0x1d, false);
        },
        applyAudio(muted) { pc?.emu.setMuted(muted); },
        applyMouseSpeed: motion.setSpeed,
        disk,
        mediaCache,
        guestDocument: () => frame?.contentDocument,
    });

    const say = message => { status.textContent = message; };
    const readScreen = () => readTextScreen(pc.emu.Module.HEAPU8, pc.ui.runningProfile.gfxcard);
    const clipboard = attachGuestClipboard({
        surface: screen,
        keyboard: pcemKeyboard(() => pc?.emu),
        charset: () => pasteCharset(exhibit.family, Boolean(readScreen())),
        readScreen,
        capture: captureScreen,
        say,
    });
    const enabled = value => controls.forEach(control => { control.disabled = !value; });
    function showDisk(drive, name, entry, movement) {
        drives.show(drive, { name, entry, movement, running: Boolean(pc) });
    }

    function off(message) {
        personalDisk?.release();
        personalDisk = undefined;
        finishing = false;
        disk.stop();
        pc = undefined;
        frame?.remove();
        frame = undefined;
        setScanlineRaster(screen, 0, 0, 0);
        lamp.classList.remove('lit');
        power.disabled = false;
        power.setAttribute('aria-label', 'Power on');
        root.querySelector('[data-action=pause]').textContent = 'Pause';
        enabled(false);
        for (const drive of ['fda', 'fdb', 'cdrom']) showDisk(drive, config.initial[drive]);
        say(message);
    }

    async function finish(emu, diskId, freeze = false) {
        if (finishing) return;
        finishing = true;
        let pausedForSave = false;
        say('Saving the personal disk…');
        try {
            await pending;
            pausedForSave = freeze && emu.state() === 1;
            if (pausedForSave) emu.setPaused(true);
            await Promise.all([personalDisk?.save(emu, diskId), floppies.flush()]);
            personalDisk?.release();
            returnToCatalog(root);
        } catch {
            if (confirm('The browser could not save this session. Leave without saving? To keep it, cancel and use Export session under PCem tools.')) {
                returnToCatalog(root);
                return;
            }
            finishing = false;
            if (pausedForSave) emu.setPaused(false);
            say('The browser could not save this session. Use Export session under PCem tools.');
        }
    }

    function resumeSound() {
        disk.resumeSound();
        if (pc?.emu.audioCtx?.state === 'suspended') pc.emu.resumeAudio();
    }
    onSoundAllowed(document, resumeSound);

    if (power) power.disabled = false;
    power?.addEventListener('click', async () => {
        disk.prepareSound();
        power.disabled = true;
        say('Starting virtual PC…');
        const source = new URL(config.url, location.href);
        for (const name of ['disk', 'fd', 'cd', 'system']) {
            if (source.searchParams.has(name)) {
                source.searchParams.set(name, mediaCache.url(source.searchParams.get(name)));
            }
        }
        try {
            if (config.installed) personalDisk = await openPCemDisk(source.href, config.diskPath);
        } catch (error) {
            off(error.message);
            return;
        }
        const session = document.createElement('iframe');
        session.title = 'Virtual PC screen';
        session.allow = 'cross-origin-isolated; fullscreen';
        if (personalDisk?.hasChanges) source.searchParams.set('autostart', '0');
        session.src = source.href;
        frame = session;
        session.addEventListener('load', () => {
            const doc = session.contentDocument;
            if (!doc) {
                off('The PCem player could not be opened. Reload the exhibit and try again.');
                return;
            }
            const style = doc.createElement('style');
            style.textContent = screenStyles;
            doc.head.append(style);
            applyMonitorSettings();
            clipboard.watch(session.contentWindow);
            onSoundAllowed(doc, resumeSound);
            const canvas = doc.getElementById('screen');
            if (canvas) {
                const fit = () => {
                    const [width, height] = canvas.style.aspectRatio.split('/').map(Number);
                    if (frame !== session || !width || !height) return;
                    const display = canvas.parentElement;
                    // DOS-era text and low-resolution graphics filled a 4:3 CRT.
                    const displayHeight = width <= 736 && canvas.height <= 400 ? width * 3 / 4 : height;
                    display.style.setProperty('--pcem-display-aspect', String(width / displayHeight));
                    const size = fitDisplay(width, displayHeight, display.clientWidth, display.clientHeight, true);
                    display.style.setProperty('--integer-width', `${size.width}px`);
                    const raster = canvas.getBoundingClientRect();
                    canvas.toggleAttribute('data-fine', needsSmoothing(raster.width, width));
                    setScanlineRaster(screen, raster.width, raster.height, canvas.height);
                };
                new MutationObserver(fit).observe(canvas, { attributeFilter: ['style', 'height'] });
                const rasterObserver = new ResizeObserver(fit);
                rasterObserver.observe(canvas.parentElement);
                rasterObserver.observe(canvas);
                fit();
            }
            const started = performance.now();
            let restored = false;
            const check = setInterval(() => {
                if (frame !== session) {
                    clearInterval(check);
                    return;
                }
                const api = session.contentWindow.__pcem;
                if (api?.ready && personalDisk?.hasChanges && !restored) {
                    const index = api.ui.profiles.findLastIndex(profile =>
                        api.emu.browserDisks.get(api.emu.diskPathId(profile.hdd?.[0]?.file))?.url === personalDisk.disk);
                    if (index >= 0) {
                        restored = true;
                        const id = api.emu.diskPathId(api.ui.profiles[index].hdd[0].file);
                        personalDisk.restore(api.emu, id);
                        api.ui.bootMachine(index).catch(error => off(error.message));
                    }
                }
                if (api?.ui.runningProfile) {
                    clearInterval(check);
                    pc = api;
                    applyMonitorSettings();
                    // Linked sessions contain temporary emulator paths. Leave
                    // the standalone PCem machine list and its saved profiles alone.
                    api.ui._persist = () => {};
                    enabled(true);
                    for (const drive of ['fda', 'fdb', 'cdrom']) {
                        const name = config.initial[drive];
                        showDisk(drive, name, name && entries.find(item => item.drive === drive && item.name === name));
                    }
                    floppies.refresh();
                    lamp.classList.add('lit');
                    power.disabled = false;
                    power.setAttribute('aria-label', 'Power controls');
                    say(matchMedia('(pointer: coarse)').matches ? 'Swipe to move the mouse. Tap to click or hold for a right-click.'
                        : 'Click the screen to use the PC. Ctrl+End releases the mouse.');
                    const emu = api.emu;
                    reportSkippedChanges(emu);
                    const diskId = emu.diskPathId(api.ui.runningProfile.hdd?.[0]?.file);
                    const module = emu.Module;
                    const mouseEvent = module.mouseEvent.bind(module);
                    module.mouseEvent = (x, y, wheel, buttons) => mouseEvent(...motion.scale(x, y), wheel, buttons);
                    if (canvas) attachTouchMouse(canvas, {
                        active: () => emu.state() === 1,
                        move(dx, dy) { module.mouseEvent(dx, dy, 0, 0); },
                        buttons(mask) { module.mouseEvent(0, 0, 0, mask); },
                    });
                    const requestedDisk = module._pcem_diskreq_disk;
                    module._pcem_diskreq_disk = () => {
                        const id = requestedDisk();
                        if (id === diskId) disk.pulse();
                        return id;
                    };
                    const originalState = emu.onState;
                    emu.onState = state => {
                        if (state === 0 && frame === session) {
                            // Copy overlay blocks before the upstream UI releases the disk.
                            finish(emu, diskId);
                        }
                        originalState(state);
                    };
                    const running = performance.now();
                    let waitingMount = linkedMount;
                    function mountLinked() {
                        const button = waitingMount;
                        waitingMount = undefined;
                        run(() => mountSoftwareDisk(button, entries, mountEntry, linkedMountOptions.fresh));
                    }
                    if (waitingMount && !config.installed) mountLinked();
                    let dirty;
                    let safe = 0;
                    const monitor = setInterval(() => {
                        if (frame !== session || emu.state() === 0) {
                            clearInterval(monitor);
                            return;
                        }
                        // Older launchers cannot tell whether the guest ejected its CD.
                        if (drives.mounted('cdrom') && emu.cdInserted?.() === false) {
                            try {
                                api.ui.setCd('');
                                showDisk('cdrom', undefined, undefined, true);
                                say('CD ejected by the guest.');
                            } catch { /* PCem is busy. The next check tries again. */ }
                        }
                        if (diskId !== null) {
                            const count = module._wasm_diskio_nblocks(diskId);
                            let changed = 0;
                            for (let block = 0; block < count; block++) {
                                if (module._wasm_diskio_block_state(diskId, block) === 2) changed++;
                            }
                            if (changed !== dirty) disk.pulse();
                            if (waitingMount && (changed > dirty || performance.now() - running > LINKED_MOUNT_LIMIT)) mountLinked();
                            dirty = changed;
                        }
                        if (!config.os2 || emu.state() !== 1) return;
                        safe = os2ShutdownScreen(canvas) ? safe + 1 : 0;
                        if (safe !== 2) return;
                        if (personalDisk || diskId === null) finish(emu, diskId);
                        else say('Shutdown complete. Export the session under PCem tools before returning to the catalog.');
                    }, 450);
                    const toasts = doc.getElementById('toasts');
                    const notifications = new MutationObserver(records => {
                        for (const record of records) {
                            for (const toast of record.addedNodes) {
                                const heading = toast.querySelector?.('.t-title')?.textContent;
                                if (heading?.startsWith('Export') || toast.classList?.contains('error')) {
                                    say([...toast.children].map(part => part.textContent).join('. '));
                                }
                            }
                        }
                    });
                    notifications.observe(toasts, { childList: true });
                } else {
                    const failure = doc.querySelector('.toast.error, .toast.err');
                    const progress = doc.getElementById('boot-msg')?.textContent;
                    if (failure || !session.contentWindow.crossOriginIsolated || performance.now() - started > 90000) {
                        clearInterval(check);
                        off(failure?.textContent || 'PCem could not start. Check PCem setup under Disk drives.');
                    } else if (progress) say(progress);
                }
            }, 150);
        }, { once: true });
        screen.append(session);
    });

    // Each drive has its own file. PCem picks the loader by extension and reopens the file on a restart.
    async function swapFloppy(drive, image) {
        const path = `/pcem/media/drive-${drive}.img`;
        await retryChange(() => pc.ui.setFloppy(floppySlot(drive), ''));
        if (!image) return;
        pc.emu.FS.writeFile(path, new Uint8Array(image));
        try {
            await retryChange(() => pc.ui.setFloppy(floppySlot(drive), path));
        } catch (error) {
            showDisk(drive);
            throw error;
        }
    }

    async function mount(drive, entry, files, { onInsert, ...options } = {}) {
        const incoming = entry?.name || files[0]?.name;
        if (files.length) await checkLocalImage(drive, files[0]);
        if (incoming) {
            const decision = drives.approveMount(drive, incoming, { entry, ...options });
            if (decision !== 'insert') return decision;
            onInsert?.();
        }
        if (drive !== 'cdrom') {
            const image = entry ? await readDiskImage(mediaCache.url(mediaUrl(entry.url)), entry) : await files[0]?.arrayBuffer();
            await floppies.detach(drive, { movement: true });
            await swapFloppy(drive, image);
            showDisk(drive, incoming, entry, true);
            return;
        }
        const { ui, emu } = pc;
        const name = root.querySelector(`[data-mounted="${drive}"]`);
        const previous = name.textContent;
        try {
            if (entry) {
                const token = emu.registerDiskUrl(new URL(mediaCache.url(mediaUrl(entry.url)), location.href).href, entry.size);
                try {
                    await emu.preloadDiskHeader(token);
                    await retryChange(() => ui.setCd(token));
                } catch (error) {
                    emu.unregisterDiskPath(token);
                    throw error;
                }
            } else if (files.length) await ui._swapCdFiles(files, name);
            else await retryChange(() => ui.setCd(''));
            showDisk(drive, incoming, entry, true);
        } catch (error) {
            name.textContent = previous;
            throw error;
        }
    }

    const mountEntry = (drive, entry, options) => mount(drive, entry, [], options);

    function run(action) {
        if (!pc || finishing) return;
        const session = pc;
        const task = pending.then(() => pc === session && action());
        pending = task.catch(error => say(error.message));
        return task;
    }

    const floppyPath = id => `/pcem/media/user-${id}.img`;
    const floppySlot = drive => drive === 'fdb' ? 1 : 0;
    const floppies = attachMyFloppies(root, exhibit, {
        approveMount: drives.approveMount,
        async insert(drive, id, bytes, name) {
            pc.emu.FS.writeFile(floppyPath(id), bytes);
            await retryChange(() => pc.ui.setFloppy(floppySlot(drive), floppyPath(id)));
            showDisk(drive, name, undefined, true);
        },
        read: (drive, id) => pc.emu.FS.readFile(floppyPath(id)),
        async eject(drive, id) {
            const slot = floppySlot(drive);
            await retryChange(() => {
                if (pc.emu.state() === 0) pc.emu.fddEject(slot);
                else pc.ui.setFloppy(slot, '');
            });
            const bytes = pc.emu.FS.readFile(floppyPath(id));
            pc.emu.FS.unlink(floppyPath(id));
            return bytes;
        },
        show: showDisk,
        running: () => Boolean(pc),
        run,
    });

    root.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || button.disabled || !pc) return;
        const { action } = button.dataset;
        if (action === 'mount') {
            const entry = entries[Number(button.dataset.index)];
            run(() => mount(entry.drive, entry, []));
        } else if (action === 'mount-software' || action === 'mount-software-next') {
            run(() => mountSoftwareDisk(button, entries, mountEntry));
        } else if (action === 'save-pcem') {
            run(async () => {
                const diskId = pc.emu.diskPathId(pc.ui.runningProfile.hdd?.[0]?.file);
                await personalDisk.save(pc.emu, diskId);
                say('Personal disk saved in this browser.');
            });
        } else if (button.hasAttribute('data-eject')) {
            run(() => mount(button.closest('[data-pcem-drive]').dataset.pcemDrive, null, []));
        } else if (action === 'pause') {
            const paused = pc.emu.state() !== 2;
            pc.emu.setPaused(paused);
            button.textContent = paused ? 'Resume' : 'Pause';
            say(paused ? 'PC paused.' : 'PC running.');
        } else if (action === 'restart') {
            run(() => {
                pc.emu.reset(true);
                if (pc.emu.state() === 2) pc.emu.setPaused(false);
                root.querySelector('[data-action=pause]').textContent = 'Pause';
            });
        } else if (action === 'stop') {
            if (window.confirm('Power off this PC and discard unsaved hard disk changes?')) {
                root.dispatchEvent(new Event('power-switch-off'));
                run(async () => {
                    await floppies.flush();
                    finishing = true;
                    pc.ui.stopMachine();
                    off('PC powered off.');
                    returnToCatalog(root);
                });
            }
        } else if (action === 'export-pcem') {
            const exportButton = frame.contentDocument.querySelector(
                '#systems-list .running button[title^="Export this system"]');
            if (exportButton) exportButton.click();
            else say('The session is unavailable to export.');
        }
    });

    onCatalogReturn(root, () => Boolean(pc), () => {
        finish(pc.emu, pc.emu.diskPathId(pc.ui.runningProfile.hdd?.[0]?.file), true);
    });
    warnBeforeUnload(() => pc && !finishing);

    addEventListener('pageshow', event => {
        if (event.persisted) location.reload();
    });
    addEventListener('pagehide', () => {
        disk.stop();
        personalDisk?.release();
    }, { once: true });

    for (const drive of root.querySelectorAll('[data-pcem-drive]')) {
        drive.querySelector(`#pcem-${drive.dataset.pcemDrive}`).addEventListener('change', event => {
            const input = event.target;
            if (input.value === '') return;
            const entry = entries[Number(input.value)];
            input.value = '';
            run(() => mount(drive.dataset.pcemDrive, entry, []));
        });
        drive.querySelector('input').addEventListener('change', event => {
            const files = [...event.target.files];
            event.target.value = '';
            if (files.length) run(() => mount(drive.dataset.pcemDrive, null, files));
        });
    }

    if (linkedMount) power?.click();
}
