export function attachTouchMouse(surface, { active, move, buttons }) {
    let finger;
    let releaseTimer;

    function release() {
        clearTimeout(releaseTimer);
        if (releaseTimer !== undefined) buttons(0);
        releaseTimer = undefined;
    }

    function stopNative(event) {
        event.preventDefault();
        event.stopPropagation();
    }

    surface.addEventListener('touchstart', event => {
        if (!active()) return;
        stopNative(event);
        release();
        if (event.touches.length !== 1) {
            finger = undefined;
            return;
        }
        const touch = event.changedTouches[0];
        finger = { id: touch.identifier, x: touch.clientX, y: touch.clientY, since: event.timeStamp, moved: false };
        surface.focus({ preventScroll: true });
        move(0, 0, touch);
    }, { passive: false });

    surface.addEventListener('touchmove', event => {
        if (!active()) return;
        stopNative(event);
        const touch = Array.from(event.changedTouches).find(point => point.identifier === finger?.id);
        if (!touch) return;
        const dx = touch.clientX - finger.x;
        const dy = touch.clientY - finger.y;
        if (!finger.moved && Math.hypot(dx, dy) < 7) return;
        finger.moved = true;
        finger.x = touch.clientX;
        finger.y = touch.clientY;
        move(dx, dy, touch);
    }, { passive: false });

    surface.addEventListener('touchend', event => {
        if (!active()) return;
        stopNative(event);
        const touch = Array.from(event.changedTouches).find(point => point.identifier === finger?.id);
        if (!touch) return;
        if (!finger.moved) {
            move(0, 0, touch);
            buttons(event.timeStamp - finger.since >= 500 ? 2 : 1);
            releaseTimer = setTimeout(release, 70);
        }
        finger = undefined;
    }, { passive: false });

    surface.addEventListener('touchcancel', event => {
        if (finger) stopNative(event);
        finger = undefined;
        release();
    }, { passive: false });
    surface.addEventListener('contextmenu', event => {
        if (finger || event.pointerType === 'touch') event.preventDefault();
    });
}
