import { decodeScreenByte } from './paste-keys.js';

// Addresses in the pinned PCem core. scripts/pcem.py checks its checksum. Its eject and mouse patches keep the layout.
const PRESSED_KEYS = 0x15a44a0;
const SENT_KEYS = 0xd9dd00;
const KEY_COUNT = 272;
const RAM_POINTER = 0xe9e1bc;
// One pointer to a mem_mapping_t for each 16 KiB of the guest's address space.
const READ_MAPPINGS = 0xd9e190;
const MAPPING_OWNER = 52;

// Offsets in the structure of each video card. A character and its attribute take 2 bytes of CGA and MDA memory.
// EGA and VGA spread them over four planes, so the next character is 8 bytes away.
const VGA = { window: 0xb8000, crtc: 57, graphics: { offset: 185 + 6, bit: 1 }, vram: 3528, size: 0x20000, cell: 8 };
const VIDEO_CARDS = {
    mda: { window: 0xb0000, crtc: 56, vram: 200, size: 0x1000, cell: 2 },
    cga: { window: 0xb8000, crtc: 60, graphics: { offset: 93, bit: 2 }, vram: 212, size: 0x4000, cell: 2 },
    ega: { window: 0xb8000, crtc: 121, graphics: { offset: 153 + 6, bit: 1 }, vram: 564, size: 0x20000, cell: 8 },
    vga: VGA,
    stealth3d_2000: VGA,
};

function pointer(memory, address) {
    return (memory[address] | memory[address + 1] << 8 | memory[address + 2] << 16 | memory[address + 3] << 24) >>> 0;
}

// CGA and MDA store the size in characters. EGA and VGA count scan lines, with the high bits in the overflow register.
function textLayout(crtc, cardName) {
    if (VIDEO_CARDS[cardName].cell === 2) return { columns: crtc[1], pitch: crtc[1], rows: crtc[6] };
    let lines = crtc[0x12] | (crtc[7] & 2) << 7;
    if (cardName !== 'ega') lines |= (crtc[7] & 0x40) << 3;
    const lineHeight = (crtc[9] & 31) + 1;
    return { columns: crtc[1] + 1, pitch: crtc[0x13] * 2, rows: Math.floor((lines + 1) / lineHeight) };
}

/** Reads the characters on a text screen, or returns undefined in a graphics mode. */
export function readTextScreen(memory, cardName) {
    const card = VIDEO_CARDS[cardName];
    const mapping = card && pointer(memory, READ_MAPPINGS + (card.window >> 14) * 4);
    // Graphics modes move the card's memory to another window.
    if (!mapping) return undefined;
    const device = pointer(memory, mapping + MAPPING_OWNER);
    if (card.graphics && memory[device + card.graphics.offset] & card.graphics.bit) return undefined;
    const crtc = memory.subarray(device + card.crtc, device + card.crtc + 32);
    const { columns, pitch, rows } = textLayout(crtc, cardName);
    const vram = pointer(memory, device + card.vram);
    const start = crtc[12] << 8 | crtc[13];
    return Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (_, column) =>
        decodeScreenByte(memory[vram + (start + row * pitch + column) * card.cell % card.size])).join(''));
}

/** Presses guest keys and reports when the emulation thread has passed them on. */
export function pcemKeyboard(emulator) {
    const memory = () => emulator().Module.HEAPU8;
    return {
        running: () => emulator()?.state() === 1,
        key(scan, down) {
            // PCem marks extended keys with bit 7.
            emulator().Module.keyEvent(scan > 0xff ? scan & 0x7f | 0x80 : scan, down);
        },
        settled() {
            const bytes = memory();
            for (let key = 0; key < KEY_COUNT; key++) {
                if (bytes[PRESSED_KEYS + key] !== bytes[SENT_KEYS + key]) return false;
            }
            return true;
        },
        biosBuffer() {
            const start = pointer(memory(), RAM_POINTER) + 0x41a;
            return memory().subarray(start, start + 4);
        },
    };
}
