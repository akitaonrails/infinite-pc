import { pasteKeys, trimScreen } from './paste-keys.js';

const CONTROL = 0x1d;
const SHIFT = 0x2a;
const ALT = 0x38;
const LEFT_SUPER = 0xe05b;
const HELD_MODIFIERS = [CONTROL, 0xe01d, SHIFT, 0x36, ALT, 0xe038];
const LETTER_ROWS = [[16, 25], [30, 38], [44, 50]];
// The BIOS buffer holds 15 keys. Leave room for keys already on their way.
const BIOS_BUFFER_LIMIT = 8;
const STUCK_AFTER = 30_000;

const isLetter = scan => LETTER_ROWS.some(([first, last]) => scan >= first && scan <= last);
const wait = duration => new Promise(resolve => setTimeout(resolve, duration));

/** Counts the keys that DOS has not read yet, from the BIOS data area at 41Ah. */
export function biosKeysWaiting([headLow, headHigh, tailLow, tailHigh]) {
    const head = headLow | headHigh << 8;
    const tail = tailLow | tailHigh << 8;
    const inBuffer = offset => offset >= 0x1e && offset < 0x3e && offset % 2 === 0;
    if (!inBuffer(head) || !inBuffer(tail)) return undefined;
    return { head, tail, count: (tail - head + 32) % 32 / 2 };
}

/**
 * Types key strokes no faster than the guest reads them.
 * keyboard.key() presses or releases a key, keyboard.settled() tells whether the guest took it,
 * and keyboard.biosBuffer() returns the four bytes at 41Ah. A guest whose BIOS ignores Alt codes needs
 * keyboard.enterCode(), which puts a character into that buffer.
 */
export async function typeKeys(strokes, keyboard, { capsLock = false, cancelled = () => false } = {}) {
    let shifted = false;
    let usesBios = false;

    async function until(ready) {
        const deadline = performance.now() + STUCK_AFTER;
        while (!ready()) {
            if (cancelled() || !keyboard.running()) return false;
            if (performance.now() > deadline) throw new Error('The PC stopped reading the keyboard, so the paste ended early.');
            await wait(4);
        }
        return true;
    }
    async function send(scan, down) {
        keyboard.key(scan, down);
        await until(keyboard.settled);
    }
    async function setShift(down) {
        if (shifted === down) return;
        shifted = down;
        await send(SHIFT, down);
    }
    async function press(scan) {
        await send(scan, true);
        await send(scan, false);
    }
    const waiting = () => biosKeysWaiting(keyboard.biosBuffer());

    for (const scan of HELD_MODIFIERS) await send(scan, false);
    let typed = 0;
    try {
        for (const { scan, shift = false, alt, code } of strokes) {
            if (cancelled() || !keyboard.running()) break;
            const before = waiting();
            if (alt && before && keyboard.enterCode) {
                keyboard.enterCode(code, before.tail);
            } else if (alt) {
                await setShift(false);
                await send(ALT, true);
                for (const digit of alt) await press(digit);
                await send(ALT, false);
            } else {
                await setShift(shift !== (capsLock && isLetter(scan)));
                await press(scan);
            }
            typed++;
            await wait(4);
            // Windows, OS/2, and Unix read the keyboard themselves and leave this buffer alone.
            const after = waiting();
            usesBios ||= Boolean(before && after && before.tail !== after.tail);
            if (usesBios) await until(() => !(waiting()?.count > BIOS_BUFFER_LIMIT));
        }
    } finally {
        keyboard.key(SHIFT, false);
    }
    return typed;
}

const isControlKey = code => code === 'ControlLeft' || code === 'ControlRight';
const isSuperKey = code => code === 'MetaLeft' || code === 'MetaRight';
const isEditable = element => Boolean(element?.closest?.('input, textarea, select, [contenteditable]'));

/**
 * Connects the browser clipboard to a guest.
 * Super+C and Super+V or Ctrl+Shift+C and Ctrl+Shift+V copy and paste. Ctrl+C and Ctrl+V stay with the guest.
 */
export function attachGuestClipboard({ surface, keyboard, charset, readScreen, capture, say }) {
    let controlHeld = false;
    let superHeld = false;
    let superWaiting = false;
    let guestControl;
    let capsLock = false;
    let pasting = false;
    let cancelPaste = false;
    let readTimer;

    async function paste(text) {
        clearTimeout(readTimer);
        if (pasting) return;
        const strokes = pasteKeys(text, charset());
        if (!strokes.length) {
            say('The clipboard has no text to paste.');
            return;
        }
        pasting = true;
        cancelPaste = false;
        const size = `${strokes.length} ${strokes.length === 1 ? 'character' : 'characters'}`;
        say(`Pasting ${size}. Press Esc to stop.`);
        try {
            const typed = await typeKeys(strokes, keyboard, { capsLock, cancelled: () => cancelPaste });
            say(typed === strokes.length ? `Pasted ${size}.` : `Paste stopped after ${typed} of ${size}.`);
        } catch (error) {
            say(error.message);
        } finally {
            pasting = false;
        }
    }

    async function readClipboard() {
        let text;
        try {
            text = await navigator.clipboard.readText();
        } catch {
            say('The browser blocked the clipboard. Press Ctrl+Shift+V, or allow clipboard access for this site.');
            return;
        }
        await paste(text);
    }

    async function copy() {
        try {
            const rows = readScreen();
            if (rows) {
                const text = trimScreen(rows);
                if (!text) {
                    say('The screen has no text to copy.');
                    return;
                }
                await navigator.clipboard.writeText(text);
                say('Screen text copied.');
                return;
            }
            // Safari and Firefox need the write to start before the picture is ready.
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': capture() })]);
            say('Copied a picture of the screen. Text can only be copied from text screens.');
        } catch {
            say('The browser blocked the clipboard. Allow clipboard access for this site.');
        }
    }

    function inGuest(target) {
        const page = target.ownerDocument ?? target;
        if (page !== document) return true;
        if (surface.contains(target)) return true;
        return target === document.body && !document.querySelector('dialog[open]') && getSelection().isCollapsed;
    }

    function swallow(event) {
        event.preventDefault();
        event.stopImmediatePropagation();
    }

    function keyDown(event) {
        const { code } = event;
        if (isControlKey(code)) {
            controlHeld = true;
            // The desktop can keep the release of the Super key to itself.
            superHeld = event.metaKey;
        }
        const isSuper = isSuperKey(code);
        if (isSuper) superHeld = true;
        if (!keyboard.running() || isEditable(event.target) || !inGuest(event.target)) return;
        if (pasting) {
            swallow(event);
            if (code === 'Escape') cancelPaste = true;
            return;
        }
        const guestFocused = event.target !== document.body;
        if (isSuper && guestFocused) {
            // Windows opens the Start menu when this key goes up, so hold it back until its shortcut is known.
            superWaiting = true;
            swallow(event);
            return;
        }
        // Some desktops, such as Omarchy, turn Super+C into Ctrl+C. No Ctrl key goes down first.
        const fromDesktop = event.ctrlKey && (superHeld || !controlHeld);
        const shortcut = !event.altKey && (event.metaKey || fromDesktop || (event.ctrlKey && event.shiftKey));
        if (shortcut && code === 'KeyC') {
            superWaiting = false;
            swallow(event);
            if (!event.repeat) copy();
            return;
        }
        if (shortcut && code === 'KeyV') {
            superWaiting = false;
            // The browser follows with a paste event that needs no permission. It skips this for a plain Super+V.
            event.stopImmediatePropagation();
            if (event.repeat) event.preventDefault();
            else readTimer = setTimeout(readClipboard, 150);
            return;
        }
        if (!guestFocused) return;
        if (fromDesktop && !event.altKey && !guestControl) {
            superWaiting = false;
            guestControl = code;
            keyboard.key(CONTROL, true);
        } else if (superWaiting) {
            superWaiting = false;
            keyboard.key(LEFT_SUPER, true);
        }
        if (code === 'CapsLock' && !event.repeat) capsLock = !capsLock;
    }

    function keyUp(event) {
        const { code } = event;
        if (isControlKey(code)) controlHeld = false;
        const isSuper = isSuperKey(code);
        if (isSuper) superHeld = false;
        if (!keyboard.running()) return;
        if (pasting) {
            event.stopImmediatePropagation();
            return;
        }
        if (isSuper) {
            event.stopImmediatePropagation();
            if (superWaiting) keyboard.key(LEFT_SUPER, true);
            superWaiting = false;
            keyboard.key(LEFT_SUPER, false);
        }
        if (guestControl === code) {
            guestControl = undefined;
            // Let the emulator release the letter first.
            setTimeout(() => keyboard.key(CONTROL, false), 40);
        }
    }

    function onPaste(event) {
        if (!keyboard.running() || isEditable(event.target) || !inGuest(event.target)) return;
        event.preventDefault();
        paste(event.clipboardData.getData('text/plain'));
    }

    function reset() {
        controlHeld = superHeld = superWaiting = false;
        if (guestControl && keyboard.running()) keyboard.key(CONTROL, false);
        guestControl = undefined;
    }

    /** Follows the shortcuts of a window. PCem has one of its own. */
    function watch(view) {
        view.addEventListener('keydown', keyDown, { capture: true });
        view.addEventListener('keyup', keyUp, { capture: true });
        view.addEventListener('paste', onPaste, { capture: true });
        view.addEventListener('blur', () => { if (!document.hasFocus()) reset(); });
    }
    watch(window);
    return { watch };
}
