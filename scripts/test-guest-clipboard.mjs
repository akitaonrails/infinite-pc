import assert from 'node:assert/strict';
import test from 'node:test';
import { attachGuestClipboard, biosKeysWaiting, typeKeys } from '../src/guest-clipboard.js';
import { decodeScreenByte, pasteCharset, pasteKeys, trimScreen } from '../src/paste-keys.js';
import { readTextScreen } from '../src/pcem-guest.js';

const LAYOUT = {
    2: '1!', 3: '2@', 4: '3#', 5: '4$', 6: '5%', 7: '6^', 8: '7&', 9: '8*', 10: '9(', 11: '0)', 12: '-_', 13: '=+',
    15: '\t\t', 16: 'qQ', 17: 'wW', 18: 'eE', 19: 'rR', 20: 'tT', 21: 'yY', 22: 'uU', 23: 'iI', 24: 'oO', 25: 'pP',
    26: '[{', 27: ']}', 28: '\n\n', 30: 'aA', 31: 'sS', 32: 'dD', 33: 'fF', 34: 'gG', 35: 'hH', 36: 'jJ', 37: 'kK',
    38: 'lL', 39: ';:', 40: '\'"', 41: '`~', 43: '\\|', 44: 'zZ', 45: 'xX', 46: 'cC', 47: 'vV', 48: 'bB', 49: 'nN',
    50: 'mM', 51: ',<', 52: '.>', 53: '/?', 57: '  ',
};
const KEYPAD = { 0x47: 7, 0x48: 8, 0x49: 9, 0x4b: 4, 0x4c: 5, 0x4d: 6, 0x4f: 1, 0x50: 2, 0x51: 3, 0x52: 0 };

/** A PC that turns scan codes back into text the way a US BIOS does. */
class Guest {
    held = new Set();
    text = '';
    log = [];
    active = true;
    capsLock = false;
    head = 0x1e;
    tail = 0x1e;
    alt = '';
    deepest = 0;
    constructor({ bios = false } = {}) { this.bios = bios; }

    running = () => this.active;
    settled = () => true;
    biosBuffer = () => [this.head, 0, this.tail, 0];
    key = (scan, down) => {
        this.log.push([scan, down]);
        if (!down) {
            this.held.delete(scan);
            if (scan === 0x38 && this.alt) this.accept(`<${this.alt}>`);
            if (scan === 0x38) this.alt = '';
            return;
        }
        this.held.add(scan);
        if (this.held.has(0x38) && scan in KEYPAD) this.alt += KEYPAD[scan];
        else if (LAYOUT[scan] && this.held.has(0x1d)) this.accept(`^${LAYOUT[scan][0]}`);
        else if (LAYOUT[scan]) {
            const shift = this.held.has(0x2a) || this.held.has(0x36);
            const letter = /[a-z]/.test(LAYOUT[scan][0]);
            this.accept(LAYOUT[scan][Number(shift !== (this.capsLock && letter))]);
        }
    };

    accept(typed) {
        if (this.bios) {
            const waiting = biosKeysWaiting(this.biosBuffer()).count;
            if (waiting === 15) return; // The BIOS beeps and drops the key.
            this.tail = this.tail === 0x3c ? 0x1e : this.tail + 2;
            this.deepest = Math.max(this.deepest, waiting + 1);
        }
        this.text += typed;
    }
    read() {
        if (this.head !== this.tail) this.head = this.head === 0x3c ? 0x1e : this.head + 2;
    }
}

async function type(text, charset, guest = new Guest(), options) {
    await typeKeys(pasteKeys(text, charset), guest, options);
    return guest.text;
}

const ASCII = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('');

test('Every printable ASCII character, Tab, and Enter reach the guest unchanged', async () => {
    assert.equal(await type(`${ASCII}\tend\n`, 'ascii'), `${ASCII}\tend\n`);
});

test('Line endings from any system become one Enter', async () => {
    assert.equal(await type('a\r\nb\rc\nd\u2028e', 'dos'), 'a\nb\nc\nd\ne');
});

test('Accents use the Alt codes each guest understands', async () => {
    assert.equal(await type('café', 'dos'), 'caf<130>');
    assert.equal(await type('cafe\u0301 ñ ░', 'dos'), 'caf<130> <164> <176>');
    // Code page 437 has no ã. Windows takes it from its own set, and others get the plain letter.
    assert.equal(await type('São', 'windows'), 'S<0227>o');
    assert.equal(await type('São', 'dos'), 'Sao');
    assert.equal(await type('São café', 'ascii'), 'Sao cafe');
    assert.equal(await type('“Hi” – 5 €', 'windows'), '<0147>Hi<0148> <0150> 5 <0128>');
});

test('Characters an old PC lacks turn into plain text', async () => {
    assert.equal(await type('“Hi” – it’s… 5 €', 'dos'), '"Hi" - it\'s... 5 EUR');
    assert.equal(await type('łódź Ōsaka', 'ascii'), 'lodz Osaka');
    assert.equal(await type('ok 😀 日', 'dos'), 'ok ? ?');
});

test('Hidden and control characters are left out', async () => {
    assert.equal(await type('\ufeffa\u200bb\x1b[31mc\x03\x08d\u00a0e', 'ascii'), 'ab[31mcd e');
});

test('Each family gets a character set it can type', () => {
    assert.equal(pasteCharset('Windows', false), 'windows');
    assert.equal(pasteCharset('Windows NT', false), 'windows');
    assert.equal(pasteCharset('Windows', true), 'dos');
    assert.equal(pasteCharset('OS/2', false), 'dos');
    for (const family of ['Unix', 'Linux', 'Other']) assert.equal(pasteCharset(family, true), 'ascii');
});

test('A paste releases the shortcut keys first and leaves Shift up', async () => {
    const guest = new Guest();
    for (const scan of [0x1d, 0x2a]) guest.key(scan, true);
    assert.equal(await type('abC', 'dos', guest), 'abC');
    assert.equal(guest.held.size, 0);
});

test('Caps Lock does not change the case of a paste', async () => {
    const guest = new Guest();
    guest.capsLock = true;
    assert.equal(await type('Dir C:1!', 'dos', guest, { capsLock: true }), 'Dir C:1!');
});

test('A slow DOS program loses no keys', async () => {
    const guest = new Guest({ bios: true });
    const reader = setInterval(() => guest.read(), 12);
    const text = 'The quick brown fox jumps over the lazy dog.\n'.repeat(2);
    assert.equal(await type(text, 'dos', guest), text);
    clearInterval(reader);
    assert.ok(guest.deepest < 15);
    assert.ok(guest.deepest > 5, 'The buffer should be used, not avoided');
});

test('A BIOS without Alt codes gets the character in its buffer', async () => {
    const guest = new Guest({ bios: true });
    guest.enterCode = (code, tail) => {
        assert.equal(tail, guest.tail);
        guest.accept(`[${code}]`);
    };
    assert.equal(await type('aé░B', 'dos', guest), 'a[130][176]B');
    assert.equal(guest.log.some(([scan, down]) => scan === 0x38 && down), false);
});

test('A paste stops when it is cancelled or the PC is switched off', async () => {
    const guest = new Guest();
    let typed = await typeKeys(pasteKeys('ABCDEF', 'dos'), guest, { cancelled: () => guest.text.length === 3 });
    assert.equal(typed, 3);
    assert.equal(guest.held.size, 0);
    guest.active = false;
    typed = await typeKeys(pasteKeys('ABC', 'dos'), guest);
    assert.equal(typed, 0);
});

test('The BIOS buffer counts waiting keys across its end and rejects other data', () => {
    assert.equal(biosKeysWaiting([0x1e, 0, 0x1e, 0]).count, 0);
    assert.equal(biosKeysWaiting([0x3a, 0, 0x20, 0]).count, 3);
    assert.equal(biosKeysWaiting([0x3a, 7, 0x20, 0]), undefined);
    assert.equal(biosKeysWaiting([0, 0, 0, 0]), undefined);
});

test('Copied screens lose their padding but keep their layout', () => {
    assert.equal(trimScreen(['      ', 'C:\\>dir   ', '', '  2 files\0\0', '   ']), 'C:\\>dir\n\n  2 files');
    assert.equal(decodeScreenByte(0x82), 'é');
    assert.equal(decodeScreenByte(0xc4), '─');
    assert.equal(decodeScreenByte(0), ' ');
});

function videoMemory({ window, crtcOffset, vramOffset, cell, crtc, text, start = 0 }) {
    const memory = new Uint8Array(0xd9e190 + 0x40000);
    const view = new DataView(memory.buffer);
    const [mapping, device, vram] = [0x1000, 0x2000, 0x4000];
    view.setUint32(0xd9e190 + (window >> 14) * 4, mapping, true);
    view.setUint32(mapping + 52, device, true);
    view.setUint32(device + vramOffset, vram, true);
    for (const [register, value] of Object.entries(crtc)) memory[device + crtcOffset + Number(register)] = value;
    [...text].forEach((character, index) => { memory[vram + (start + index) * cell] = character.charCodeAt(0); });
    return { memory, device };
}

test('PCem text screens are read from CGA and scrolled VGA memory', () => {
    const cga = videoMemory({ window: 0xb8000, crtcOffset: 60, vramOffset: 212, cell: 2,
        crtc: { 1: 40, 6: 25 }, text: 'A>dir'.padEnd(40) + 'COMMAND  COM' });
    const rows = readTextScreen(cga.memory, 'cga');
    assert.equal(rows.length, 25);
    assert.equal(trimScreen(rows), 'A>dir\nCOMMAND  COM');
    cga.memory[cga.device + 93] = 2;
    assert.equal(readTextScreen(cga.memory, 'cga'), undefined);

    const vga = videoMemory({ window: 0xb8000, crtcOffset: 57, vramOffset: 3528, cell: 8, start: 80,
        crtc: { 1: 79, 7: 0x1f, 9: 0x4f, 12: 0, 13: 80, 0x12: 0x8f, 0x13: 40 }, text: 'login:'.padEnd(80) + 'root' });
    assert.equal(readTextScreen(vga.memory, 'vga').length, 25);
    assert.equal(trimScreen(readTextScreen(vga.memory, 'vga')), 'login:\nroot');
    vga.memory[vga.device + 191] = 1;
    assert.equal(readTextScreen(vga.memory, 'vga'), undefined);
    assert.equal(readTextScreen(vga.memory, 'voodoo'), undefined);
});

/** A page with a focused guest screen, driven by the events a browser sends. */
function desk(context, { rows, clipboard = '' } = {}) {
    const listeners = {};
    const page = { hasFocus: () => true, querySelector: () => null };
    page.body = { ownerDocument: page };
    const screen = { ownerDocument: page, contains: target => target === screen, closest: () => null };
    const search = { ownerDocument: page, closest: selector => selector.includes('input') };
    const guest = new Guest();
    const board = { text: clipboard, reads: 0, items: [], denied: false };
    const messages = [];
    const globals = {
        document: page,
        window: { addEventListener: (type, listener) => { listeners[type] = listener; } },
        getSelection: () => ({ isCollapsed: true }),
        ClipboardItem: class { constructor(contents) { this.contents = contents; } },
        navigator: { clipboard: {
            async readText() {
                board.reads++;
                if (board.denied) throw new Error('denied');
                return board.text;
            },
            async writeText(text) { board.text = text; },
            async write(items) { board.items.push(...items); },
        } },
    };
    for (const [name, value] of Object.entries(globals)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
        context.after(() => {
            if (original) Object.defineProperty(globalThis, name, original);
            else delete globalThis[name];
        });
    }
    attachGuestClipboard({ surface: screen, keyboard: guest, charset: () => 'dos', readScreen: () => rows,
        capture: async () => 'picture', say: message => messages.push(message) });

    const passed = [];
    function fire(type, code, { target = screen, ...modifiers } = {}) {
        const event = { type, code, target, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, repeat: false,
            prevented: false, stopped: false, ...modifiers,
            preventDefault() { this.prevented = true; },
            stopImmediatePropagation() { this.stopped = true; } };
        listeners[type](event);
        if (!event.stopped) passed.push(`${type === 'keydown' ? '+' : '-'}${code}`);
        return event;
    }
    function pasteEvent(target = screen) {
        const event = { target, clipboardData: { getData: () => board.text }, prevented: false,
            preventDefault() { this.prevented = true; } };
        listeners.paste(event);
        return event;
    }
    const finished = () => new Promise(resolve => {
        const check = setInterval(() => {
            if (!/^(Pasted|Paste stopped|Screen text|Copied|The )/.test(messages.at(-1))) return;
            clearInterval(check);
            resolve();
        }, 5);
    });
    return { fire, pasteEvent, guest, board, messages, passed, finished, screen, search, page };
}

test('Ctrl+Shift+V pastes through the event the browser sends', async context => {
    const pc = desk(context, { clipboard: 'Dir' });
    pc.fire('keydown', 'ControlLeft', { ctrlKey: true });
    pc.fire('keydown', 'ShiftLeft', { ctrlKey: true, shiftKey: true });
    const v = pc.fire('keydown', 'KeyV', { ctrlKey: true, shiftKey: true });
    assert.equal(v.stopped, true);
    assert.equal(v.prevented, false, 'The browser must stay free to send its paste event');
    assert.equal(pc.pasteEvent().prevented, true);
    await pc.finished();
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(pc.guest.text, 'Dir');
    assert.equal(pc.board.reads, 0);
    assert.equal(pc.messages.at(-1), 'Pasted 3 characters.');
});

test('Super+V reads the clipboard itself and never opens the Start menu', async context => {
    const pc = desk(context, { clipboard: 'ver' });
    pc.fire('keydown', 'MetaLeft', { metaKey: true });
    pc.fire('keydown', 'KeyV', { metaKey: true });
    await pc.finished();
    pc.fire('keyup', 'KeyV', { metaKey: true });
    pc.fire('keyup', 'MetaLeft');
    assert.equal(pc.guest.text, 'ver');
    assert.equal(pc.guest.log.some(([scan, down]) => scan === 0xe05b && down), false);
});

test('Omarchy sends Super+V as Ctrl+V without a Ctrl key', async context => {
    const pc = desk(context, { clipboard: 'ok' });
    pc.fire('keydown', 'MetaLeft', { metaKey: true });
    pc.fire('keydown', 'KeyV', { ctrlKey: true });
    pc.pasteEvent();
    await pc.finished();
    assert.equal(pc.guest.text, 'ok');
    assert.deepEqual(pc.passed, []);
});

test('Ctrl+C and Ctrl+V stay with the guest', context => {
    const pc = desk(context, { clipboard: 'host' });
    pc.fire('keydown', 'ControlLeft', { ctrlKey: true });
    pc.fire('keydown', 'KeyC', { ctrlKey: true });
    pc.fire('keyup', 'KeyC', { ctrlKey: true });
    pc.fire('keydown', 'KeyV', { ctrlKey: true });
    assert.deepEqual(pc.passed, ['+ControlLeft', '+KeyC', '-KeyC', '+KeyV']);
    assert.equal(pc.board.text, 'host');
    assert.deepEqual(pc.messages, []);
});

test('The Super key alone still opens the Start menu, and Super+R still works', context => {
    const pc = desk(context);
    pc.fire('keydown', 'MetaLeft', { metaKey: true });
    assert.deepEqual(pc.guest.log, []);
    pc.fire('keyup', 'MetaLeft');
    assert.deepEqual(pc.guest.log, [[0xe05b, true], [0xe05b, false]]);
    pc.guest.log.length = 0;
    pc.fire('keydown', 'MetaLeft', { metaKey: true });
    pc.fire('keydown', 'KeyR', { metaKey: true });
    assert.deepEqual(pc.guest.log, [[0xe05b, true]]);
    assert.equal(pc.passed.at(-1), '+KeyR');
});

test('A Super key released elsewhere does not turn the next Ctrl+C into a copy', context => {
    const pc = desk(context, { clipboard: 'host' });
    pc.fire('keydown', 'MetaLeft', { metaKey: true });
    pc.fire('keydown', 'ControlLeft', { ctrlKey: true });
    assert.equal(pc.fire('keydown', 'KeyC', { ctrlKey: true }).stopped, false);
    assert.deepEqual(pc.messages, []);
});

test('The Super key outside the guest screen leaves the guest alone', context => {
    const pc = desk(context);
    pc.fire('keydown', 'MetaLeft', { metaKey: true, target: pc.page.body });
    pc.fire('keydown', 'KeyR', { metaKey: true, target: pc.page.body });
    assert.equal(pc.guest.log.some(([, down]) => down), false);
});

test('Other shortcuts Omarchy translates reach the guest with Ctrl held', async context => {
    const pc = desk(context);
    pc.fire('keydown', 'KeyA', { ctrlKey: true });
    pc.fire('keyup', 'KeyA', { ctrlKey: true });
    await new Promise(resolve => setTimeout(resolve, 80));
    assert.deepEqual(pc.passed, ['+KeyA', '-KeyA']);
    assert.deepEqual(pc.guest.log, [[0x1d, true], [0x1d, false]]);
});

test('Copying takes the text of a text screen or a picture of a graphical one', async context => {
    const dos = desk(context, { rows: ['C:\\>ver  ', 'MS-DOS  '] });
    dos.fire('keydown', 'MetaLeft', { metaKey: true });
    const c = dos.fire('keydown', 'KeyC', { metaKey: true });
    assert.equal(c.prevented, true, 'Chrome opens its inspector on Ctrl+Shift+C');
    await dos.finished();
    assert.equal(dos.board.text, 'C:\\>ver\nMS-DOS');

    const windows = desk(context, { clipboard: 'kept' });
    windows.fire('keydown', 'KeyC', { ctrlKey: true, shiftKey: true });
    await windows.finished();
    assert.equal(await windows.board.items[0].contents['image/png'], 'picture');
});

test('Keys pressed during a paste cannot disturb it, and Esc stops it', async context => {
    const pc = desk(context, { clipboard: 'A'.repeat(200) });
    pc.pasteEvent();
    await new Promise(resolve => setTimeout(resolve, 60));
    assert.equal(pc.fire('keyup', 'ShiftLeft').stopped, true);
    assert.equal(pc.fire('keydown', 'KeyX').stopped, true);
    pc.fire('keydown', 'Escape');
    await pc.finished();
    assert.match(pc.messages.at(-1), /^Paste stopped after \d+ of 200 characters\.$/);
    assert.match(pc.guest.text, /^A+$/);
    assert.equal(pc.fire('keydown', 'KeyX').stopped, false);
});

test('Text fields, open dialogs, and a PC that is off keep normal clipboard keys', context => {
    const pc = desk(context, { clipboard: 'host' });
    assert.equal(pc.pasteEvent(pc.search).prevented, false);
    assert.equal(pc.fire('keydown', 'KeyV', { metaKey: true, target: pc.search }).stopped, false);
    pc.page.querySelector = () => ({});
    assert.equal(pc.pasteEvent(pc.page.body).prevented, false);
    pc.guest.active = false;
    assert.equal(pc.pasteEvent().prevented, false);
    assert.deepEqual(pc.guest.log, []);
});

test('A blocked or empty clipboard is explained', async context => {
    const pc = desk(context);
    pc.pasteEvent();
    assert.equal(pc.messages.at(-1), 'The clipboard has no text to paste.');
    pc.board.denied = true;
    pc.messages.length = 0;
    pc.fire('keydown', 'KeyV', { metaKey: true });
    await pc.finished();
    assert.match(pc.messages.at(-1), /Press Ctrl\+Shift\+V/);
});
