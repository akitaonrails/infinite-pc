import screenStyles from './pcem-screen.css?inline';

// The standalone PCem UI stays available. In an exhibit, its engine runs
// in a same-origin frame and the exhibit owns the visible controls.
export function attachPCem(root, config, entries) {
    const screen = root.querySelector('.pcem-screen');
    const power = root.querySelector('[data-power]');
    const lamp = root.querySelector('.power');
    const status = root.querySelector('[role=status]');
    const controls = [...root.querySelectorAll('[data-runtime]')];
    let frame;
    let pc;
    let pending = Promise.resolve();

    const say = message => { status.textContent = message; };
    const enabled = value => controls.forEach(control => { control.disabled = !value; });
    function showDisk(drive, name) {
        const label = root.querySelector(`[data-mounted="${drive}"]`);
        if (label) label.textContent = name || 'Empty';
    }

    function off(message) {
        pc = undefined;
        frame?.remove();
        frame = undefined;
        lamp.classList.remove('lit');
        power.disabled = false;
        power.textContent = 'Power on';
        root.querySelector('[data-action=pause]').textContent = 'Pause';
        enabled(false);
        for (const drive of ['fda', 'fdb', 'cdrom']) showDisk(drive, config.initial[drive]);
        say(message);
    }

    power.addEventListener('click', () => {
        power.disabled = true;
        power.textContent = 'Starting…';
        say('Starting virtual PC…');
        const session = document.createElement('iframe');
        session.title = 'Virtual PC screen';
        session.allow = 'cross-origin-isolated; fullscreen';
        session.src = config.url;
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
            const started = performance.now();
            const check = setInterval(() => {
                if (frame !== session) {
                    clearInterval(check);
                    return;
                }
                const api = session.contentWindow.__pcem;
                if (api?.ui.runningProfile) {
                    clearInterval(check);
                    pc = api;
                    // Linked sessions contain temporary emulator paths. Leave
                    // the standalone PCem machine list and its saved profiles alone.
                    api.ui._persist = () => {};
                    enabled(true);
                    lamp.classList.add('lit');
                    power.textContent = 'Powered on';
                    say('Click the screen to use the PC. Ctrl+End releases the mouse.');
                    const state = doc.getElementById('st-state');
                    const observer = new MutationObserver(() => {
                        if (frame !== session || state.textContent === 'idle') {
                            observer.disconnect();
                            if (frame === session) off('PCem stopped. Power on to start a new session.');
                        }
                    });
                    observer.observe(state, { childList: true });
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

    async function mount(drive, entry, files) {
        const { ui, emu } = pc;
        const name = root.querySelector(`[data-mounted="${drive}"]`);
        const previous = name.textContent;
        try {
            if (entry && drive === 'cdrom') {
                const token = emu.registerDiskUrl(new URL(entry.url, location.href).href, entry.size);
                try {
                    await emu.preloadDiskHeader(token);
                    ui.setCd(token);
                } catch (error) {
                    emu.unregisterDiskPath(token);
                    throw error;
                }
            } else if (drive === 'cdrom') {
                if (files.length) await ui._swapCdFiles(files, name);
                else ui.setCd('');
            } else {
                const slot = drive === 'fdb' ? 1 : 0;
                if (entry) {
                    const response = await fetch(entry.url);
                    if (!response.ok) throw new Error(`Disk image is unavailable (HTTP ${response.status}).`);
                    files = [new File([await response.blob()], entry.name + '.img')];
                }
                if (files.length) await ui._swapFloppyFile(slot, files[0], name);
                else ui.setFloppy(slot, '');
            }
            showDisk(drive, entry?.name || files[0]?.name);
        } catch (error) {
            name.textContent = previous;
            throw error;
        }
    }

    function run(action) {
        if (!pc) return;
        const session = pc;
        pending = pending.then(() => pc === session && action()).catch(error => say(error.message));
    }

    root.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || button.disabled || !pc) return;
        const { action } = button.dataset;
        if (action === 'fullscreen') {
            root.querySelector('.crt').requestFullscreen().catch(error => say(error.message));
        } else if (action === 'mount') {
            const entry = entries[Number(button.dataset.index)];
            run(() => mount(entry.drive, entry, []));
        } else if (button.hasAttribute('data-eject')) {
            run(() => mount(button.closest('[data-pcem-drive]').dataset.pcemDrive, null, []));
        } else if (action === 'pause') {
            const paused = pc.emu.state() !== 2;
            pc.emu.setPaused(paused);
            button.textContent = paused ? 'Resume' : 'Pause';
        } else if (action === 'restart') {
            run(() => pc.emu.reset(true));
        } else if (action === 'stop') {
            if (window.confirm('Power off this PC and discard changes from this session?')) {
                run(() => {
                    pc.ui.stopMachine();
                    off('PC powered off.');
                    power.focus();
                });
            }
        } else if (action === 'export-pcem') {
            const exportButton = frame.contentDocument.querySelector(
                '#systems-list .running button[title^="Export this system"]');
            if (exportButton) exportButton.click();
            else say('The session is unavailable to export.');
        }
    });

    for (const drive of root.querySelectorAll('[data-pcem-drive]')) {
        drive.querySelector('select').addEventListener('change', event => {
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
}
