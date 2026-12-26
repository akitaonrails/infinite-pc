export function onCatalogReturn(root, isRunning, save) {
    root.addEventListener('click', event => {
        if (!event.target.closest('.leave-pc, .crt-menu-panel a[href="/"]') || event.button !== 0
            || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !isRunning()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        save();
    }, { capture: true });
}

// The Back button and closing the tab skip the save that runs when leaving through the page.
export function warnBeforeUnload(hasUnsavedSession) {
    addEventListener('beforeunload', event => {
        if (hasUnsavedSession()) event.preventDefault();
    });
}

export function attachDrawerDock(root) {
    const dock = root.querySelector('.player-drawers');
    const notice = root.querySelector('[data-mount-notice]');
    let noticeTimer;
    const openDrawer = () => dock.querySelector('.drawer[open]');
    function closeDrawer(restoreFocus) {
        const drawer = openDrawer();
        if (!drawer) return;
        drawer.open = false;
        if (restoreFocus) drawer.querySelector('summary').focus({ preventScroll: true });
    }

    function measure() {
        root.style.setProperty('--dock-height', `${dock.offsetHeight}px`);
    }
    measure();
    new ResizeObserver(measure).observe(dock);

    dock.addEventListener('software-mounted', event => {
        clearTimeout(noticeTimer);
        notice.dataset.drive = event.detail.drive;
        notice.textContent = event.detail.text;
        notice.hidden = false;
        noticeTimer = setTimeout(() => { notice.hidden = true; }, 5000);
    });
    dock.addEventListener('click', event => {
        if (event.target.closest('[data-close-drawer]')) closeDrawer(true);
        const mounted = event.target.closest('[data-open-drive]');
        if (mounted?.dataset.openDrive) {
            const drives = dock.querySelector('#disk-drives');
            drives.open = true;
            drives.querySelector(`[data-mounted="${mounted.dataset.openDrive}"]`)
                ?.closest('.drive').querySelector('[data-drive-media]').focus();
        }
    });
    dock.addEventListener('keydown', event => {
        // A dialog opened from a drawer closes first.
        if (event.key !== 'Escape' || event.defaultPrevented || !openDrawer() || event.target.closest('dialog[open]')) return;
        event.preventDefault();
        closeDrawer(true);
    });
    document.addEventListener('pointerdown', event => {
        if (!dock.contains(event.target)) closeDrawer(false);
    });
}

export function attachPowerSwitch(root) {
    const rocker = root.querySelector('.power-rocker');
    if (!rocker) return;
    const housing = rocker.parentElement;
    const menu = housing.querySelector('.power-options');
    const lamp = root.querySelector('.power');
    const switchSound = new Audio('/assets/at-power-switch.wav');
    switchSound.preload = 'auto';
    let hoverTimer;
    const powered = () => lamp.classList.contains('lit');

    function playSwitch(off = false) {
        if (root.querySelector('input[name=muted]')?.checked) return;
        switchSound.currentTime = 0;
        switchSound.playbackRate = off ? 0.9 : 1;
        switchSound.volume = 0.7;
        switchSound.play().catch(() => {});
    }
    root.addEventListener('power-switch-off', () => playSwitch(true));

    function show(open, focus = false) {
        clearTimeout(hoverTimer);
        menu.hidden = !open;
        rocker.setAttribute('aria-expanded', String(open));
        if (focus) (open ? menu.querySelector('button:enabled') : rocker)?.focus({ preventScroll: true });
    }

    // The first click reaches the engine's existing power-on handler.
    // A live switch opens the controls instead of cutting power immediately.
    rocker.addEventListener('click', event => {
        if (!powered()) {
            if (!rocker.disabled) playSwitch();
            return;
        }
        event.stopImmediatePropagation();
        show(menu.hidden, event.detail === 0);
    }, { capture: true });
    rocker.addEventListener('contextmenu', event => {
        if (!powered()) return;
        event.preventDefault();
        show(true, true);
    });
    rocker.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && powered() && menu.hidden) {
            hoverTimer = setTimeout(() => show(true), 1600);
        }
    });
    rocker.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    housing.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || menu.hidden) return;
        event.preventDefault();
        show(false, true);
    });
    menu.addEventListener('click', event => {
        if (event.target.closest('button:enabled')) show(false, true);
    });
    document.addEventListener('pointerdown', event => {
        if (!housing.contains(event.target)) show(false);
    });
    new MutationObserver(() => {
        if (!powered()) show(false);
    }).observe(lamp, { attributes: true, attributeFilter: ['class'] });
}
