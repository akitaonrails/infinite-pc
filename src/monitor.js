import { download } from './storage.js';

export function attachMonitorMenu(root, exhibitId, { capture, sendKeys, applyAudio, applyMouseSpeed, disk, guestDocument, session, mediaCache }) {
    const crt = root.querySelector('.crt');
    const scanlines = document.createElement('canvas');
    scanlines.className = 'crt-scanline-raster';
    scanlines.width = 1;
    scanlines.height = 0;
    scanlines.setAttribute('aria-hidden', 'true');
    crt.querySelector('.guest-screen').append(scanlines);
    const menu = root.querySelector('.crt-menu');
    const trigger = menu.querySelector('summary');
    const settings = crt.querySelector('.monitor-settings');
    const { scaling, muted, mouseSpeed, diskSound, crtCurvature, crtScanlines, phosphor } = settings.querySelector('form').elements;
    const saveStates = settings.querySelector('[name=saveStates]');
    const clearStates = settings.querySelector('[data-monitor=clear-states]');
    const recoveryStatus = settings.querySelector('[data-recovery-status]');
    const status = root.querySelector('[role=status]');
    const preferenceKey = 'infinite-pc-monitor';
    const phosphorKey = `${preferenceKey}-phosphor:${exhibitId}`;
    saveStates.checked = session?.enabled() ?? false;
    saveStates.disabled = !session?.supported;
    const recoveryHint = session?.supported ? 'Save states capture the running session. Personal disks are saved separately.'
        : 'Save states are unavailable for this machine or boot mode.';
    async function refreshStateButton() {
        clearStates.disabled = true;
        if (session) clearStates.disabled = !await session.hasStates();
    }
    try {
        const preferences = JSON.parse(localStorage.getItem(preferenceKey));
        scaling.value = ['sharp', 'integer', 'smooth'].includes(preferences?.scaling) ? preferences.scaling : 'auto';
        muted.checked = preferences?.muted === true;
        diskSound.checked = preferences?.diskSound !== false;
        crtCurvature.checked = preferences?.crtCurvature !== false;
        crtScanlines.checked = preferences?.crtScanlines !== false;
        if ([...mouseSpeed.options].some(option => option.value === preferences?.mouseSpeed)) {
            mouseSpeed.value = preferences.mouseSpeed;
        }
        if (phosphor) {
            const savedPhosphor = localStorage.getItem(phosphorKey);
            if (['green', 'amber', 'color'].includes(savedPhosphor)) phosphor.value = savedPhosphor;
        }
    } catch {
        // The browser may restrict storage. Settings still work for this page.
    }

    function applySettings() {
        crt.dataset.scaling = scaling.value;
        crt.toggleAttribute('data-crt-curvature', crtCurvature.checked);
        crt.toggleAttribute('data-crt-scanlines', crtScanlines.checked);
        if (phosphor) crt.dataset.phosphor = phosphor.value === 'auto' ? phosphor.dataset.default : phosphor.value;
        const frameRoot = guestDocument?.()?.documentElement;
        if (frameRoot) frameRoot.dataset.scaling = scaling.value;
        applyAudio(muted.checked);
        applyMouseSpeed(mouseSpeed.value === 'auto' ? (exhibitId === 'win-31' ? 0.5 : 1) : Number(mouseSpeed.value));
        disk.setSound(diskSound.checked);
    }
    applySettings();

    settings.addEventListener('change', event => {
        if (event.target === saveStates) {
            session.setEnabled(saveStates.checked);
            return;
        }
        applySettings();
        if (event.target === diskSound && diskSound.checked) disk.prepareSound();
        try {
            localStorage.setItem(preferenceKey, JSON.stringify({
                scaling: scaling.value, muted: muted.checked, mouseSpeed: mouseSpeed.value, diskSound: diskSound.checked,
                crtCurvature: crtCurvature.checked, crtScanlines: crtScanlines.checked,
            }));
            if (event.target === phosphor) {
                if (phosphor.value === 'auto') localStorage.removeItem(phosphorKey);
                else localStorage.setItem(phosphorKey, phosphor.value);
            }
        } catch {
            // Keep the current page settings when storage is unavailable.
        }
    });
    menu.querySelector('[data-monitor=copy]').hidden = !navigator.clipboard?.write || !window.ClipboardItem;
    document.addEventListener('pointerdown', event => {
        if (!menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu.open) return;
        menu.open = false;
        trigger.focus({ preventScroll: true });
    });

    crt.addEventListener('click', async event => {
        const button = event.target.closest('button[data-monitor]');
        if (!button || button.disabled) return;
        const command = button.dataset.monitor;
        if (menu.open) {
            menu.open = false;
            trigger.focus({ preventScroll: true });
        }
        try {
            if (command === 'settings') {
                settings.showModal();
                recoveryStatus.textContent = recoveryHint;
                await refreshStateButton();
            } else if (command === 'clear-states') {
                if (!confirm('Clear all save states for this machine? Your personal disks and floppies will be kept.')) return;
                clearStates.disabled = true;
                try {
                    await session.clearStates();
                    recoveryStatus.textContent = 'Save states cleared. The next launch will start a fresh session.';
                } finally {
                    await refreshStateButton();
                }
            } else if (command === 'refresh-cache') {
                mediaCache.refresh();
                recoveryStatus.textContent = 'The next power-on will fetch fresh copies of this machine’s media.';
            } else if (command === 'drawer') {
                if (settings.open) settings.close();
                const drawer = document.getElementById(button.dataset.drawer);
                if (!drawer) return;
                drawer.open = true;
                drawer.querySelector('summary').focus({ preventScroll: true });
            } else if (command === 'fullscreen') {
                await crt.requestFullscreen();
            } else if (command === 'keys') {
                await sendKeys();
            } else if (command === 'save') {
                const date = new Date().toISOString().replace(/[:.]/g, '-');
                download(await capture(), `${exhibitId}-${date}.png`);
                status.textContent = 'Screenshot downloaded.';
            } else if (command === 'copy') {
                // Start clipboard access in the click handler while PNG encoding completes.
                const png = capture();
                try {
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
                } catch {
                    await png;
                    throw new Error('Clipboard access is unavailable. Use Save screenshot instead.');
                }
                status.textContent = 'Screenshot copied.';
            }
        } catch (error) {
            (settings.open ? recoveryStatus : status).textContent = error.message;
        }
    });

    return applySettings;
}

export function scaleMouseMotion() {
    let speed = 1;
    let carryX = 0;
    let carryY = 0;
    return {
        setSpeed(value) {
            if (value === speed) return;
            speed = value;
            carryX = carryY = 0;
        },
        scale(x, y) {
            carryX += x * speed;
            carryY += y * speed;
            const dx = Math.trunc(carryX);
            const dy = Math.trunc(carryY);
            carryX -= dx;
            carryY -= dy;
            return [dx, dy];
        },
    };
}

export function fitDisplay(width, height, maxWidth, maxHeight, integer) {
    const fit = Math.min(maxWidth / width, maxHeight / height);
    const deviceScale = window.devicePixelRatio || 1;
    const whole = Math.floor(fit * deviceScale);
    const scale = integer && whole >= 1 ? whole / deviceScale : fit;
    return { width: width * scale, height: height * scale };
}

export function setScanlineRaster(screen, width, height, rows) {
    const canvas = screen.querySelector('.crt-scanline-raster');
    const pixels = Math.round(height * (window.devicePixelRatio || 1));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    if (canvas.height === pixels && Number(canvas.dataset.rows) === rows) return;
    canvas.height = pixels;
    canvas.dataset.rows = rows;
    const pitch = rows > 0 ? pixels / rows : 0;
    if (pitch <= 2) return;

    const context = canvas.getContext('2d');
    const raster = context.createImageData(1, pixels);
    const strength = .14 * Math.min(1, (pitch - 2) * 3);
    const step = Math.PI / pitch;
    // Average the scanline wave over each physical pixel to avoid brightness bands at fractional zoom.
    const coverage = Math.sin(step) / step;
    for (let y = 0; y < pixels; y++) {
        const wave = Math.cos((2 * y + 1) * step) * coverage;
        raster.data[y * 4 + 3] = Math.round(255 * strength * (1 + wave) / 2);
    }
    context.putImageData(raster, 0, 0);
}

export function diskActivity(root) {
    const seekVolume = 0.21;
    const lamp = root.querySelector('.disk-light');
    let timeout;
    let enabled = false;
    let audio;
    let gain;
    let recording;
    let loading;
    let lastSeek = -Infinity;
    let nextSeek = 0;
    return {
        setSound(value) {
            enabled = value;
            if (gain) gain.gain.value = value ? seekVolume : 0;
        },
        prepareSound() {
            if (!enabled || !window.AudioContext) return;
            try {
                if (!audio) {
                    audio = new AudioContext();
                    gain = audio.createGain();
                    gain.gain.value = seekVolume;
                    gain.connect(audio.destination);
                }
                audio.resume().catch(() => {});
                if (!loading && !recording) {
                    loading = fetch('/assets/hdd-seagate.wav').then(response => {
                        if (!response.ok) throw new Error('Seek sound unavailable.');
                        return response.arrayBuffer();
                    }).then(bytes => audio.decodeAudioData(bytes)).then(buffer => {
                        recording = buffer;
                    }).catch(() => {}).finally(() => { loading = undefined; });
                }
            } catch {
                // Keep the activity indicator usable without browser audio.
            }
        },
        pulse(active = true) {
            clearTimeout(timeout);
            lamp.classList.toggle('lit', active);
            if (!active) return;
            timeout = setTimeout(() => lamp.classList.remove('lit'), 160);
            if (!enabled || !recording || audio.state !== 'running' || audio.currentTime - lastSeek < 0.15) return;
            lastSeek = audio.currentTime;
            const seek = audio.createBufferSource();
            seek.buffer = recording;
            seek.connect(gain);
            seek.onended = () => seek.disconnect();
            // Rotate through three recorded bursts at their original pitch.
            const duration = recording.duration / 3;
            seek.start(0, nextSeek * duration, duration);
            nextSeek = (nextSeek + 1) % 3;
        },
    };
}

export function returnToCatalog(root) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    root.querySelector('.power')?.classList.remove('lit');
    root.querySelector('.crt')?.classList.add('shutting-down');
    root.querySelector('[role=status]').textContent = 'PC powered off.';
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
    setTimeout(() => location.assign('/'), delay);
}

// OS/2 can finish shutdown without dropping power on an AT. Match the
// monochrome text region of its 640 × 480 "Shutdown has completed" panel.
export function os2ShutdownScreen(canvas) {
    if (canvas?.width !== 640 || canvas.height !== 480) return false;
    const { data } = canvas.getContext('2d').getImageData(186, 208, 265, 62);
    let signature = 2166136261;
    for (let index = 0; index < data.length; index += 4) {
        const ink = data[index] < 85 && data[index + 1] < 90 && data[index + 2] > 100;
        signature = Math.imul(signature ^ Number(ink), 16777619);
    }
    return (signature >>> 0) === 0x076ef8d5;
}
