// Turns clipboard text into key strokes for a guest with a US keyboard.
// Scan codes are from set 1, which both emulators accept.
const KEY_ROWS = [
    [2, '1234567890-=', '!@#$%^&*()_+'],
    [16, 'qwertyuiop[]', 'QWERTYUIOP{}'],
    [30, 'asdfghjkl;\'`', 'ASDFGHJKL:"~'],
    [43, '\\zxcvbnm,./', '|ZXCVBNM<>?'],
];
const NUMPAD_DIGITS = [0x52, 0x4f, 0x50, 0x51, 0x4b, 0x4c, 0x4d, 0x47, 0x48, 0x49];

const KEYS = new Map([['\n', { scan: 28 }], ['\t', { scan: 15 }], [' ', { scan: 57 }]]);
for (const [first, plain, shifted] of KEY_ROWS) {
    [...plain].forEach((character, index) => KEYS.set(character, { scan: first + index }));
    [...shifted].forEach((character, index) => KEYS.set(character, { scan: first + index, shift: true }));
}

// Code page 437 from 80h, the character set in the ROM of a US PC.
const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';
// Windows-1252 from 80h to 9Fh. The rest matches Unicode.
const WINDOWS_1252 = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ';

const PLAIN_TEXT = {
    '‘': "'", '’': "'", '‚': "'", '′': "'", '“': '"', '”': '"', '„': '"', '″': '"', '«': '"', '»': '"',
    '‐': '-', '‑': '-', '‒': '-', '–': '-', '—': '-', '―': '-', '−': '-', '…': '...', '•': '*', '·': '.',
    '‹': '<', '›': '>', '×': 'x', '÷': '/', '€': 'EUR', '£': 'GBP', '©': '(c)', '®': '(R)', '™': '(TM)',
    ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ł: 'l', Ł: 'L', ı: 'i',
    '→': '->', '←': '<-', '─': '-', '│': '|', '═': '=', '║': '|',
};

/** Names the characters a guest accepts through Alt codes. GEM, GeoWorks, and Unix take none. */
export function pasteCharset(family, textMode) {
    if (family.startsWith('Windows')) return textMode ? 'dos' : 'windows';
    return family === 'DOS' || family === 'OS/2' ? 'dos' : 'ascii';
}

/** Reads a byte of guest text memory as code page 437. */
export function decodeScreenByte(byte) {
    if (byte >= 0x80) return CP437[byte - 0x80];
    return byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : ' ';
}

/** Joins screen rows and drops the blank space around the text. */
export function trimScreen(rows) {
    return rows.map(row => row.replaceAll('\0', ' ').replaceAll('\u00a0', ' ').trimEnd()).join('\n')
        .replace(/^\n+/, '').trimEnd();
}

// Holding Alt and typing a number on the keypad enters a character that has no key.
function altCode(character, charset) {
    const dos = CP437.indexOf(character);
    if (dos >= 0) return String(dos + 0x80);
    if (charset !== 'windows') return undefined;
    const windows = WINDOWS_1252.indexOf(character);
    if (windows >= 0) return `0${windows + 0x80}`;
    const code = character.codePointAt(0);
    return code >= 0xa0 && code <= 0xff ? `0${code}` : undefined;
}

function plainText(character) {
    const replacement = PLAIN_TEXT[character];
    if (replacement) return replacement;
    const base = [...character.normalize('NFKD')].filter(part => KEYS.has(part)).join('');
    return base || '?';
}

/**
 * Lists the key strokes that enter a text.
 * charset is "dos" for code page 437, "windows" to add Windows-1252, or "ascii" for guests without Alt codes.
 */
export function pasteKeys(text, charset) {
    const strokes = [];
    const clean = text.normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g, '\n')
        .replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ')
        // Control characters would act as commands. The others have no width.
        .replace(/[\0-\x08\x0b-\x1f\x7f-\x9f\u00ad\u200b-\u200f\u202a-\u202e\u2060\ufe00-\ufe0f\ufeff]/g, '');
    for (const character of clean) {
        const key = KEYS.get(character);
        const code = !key && charset !== 'ascii' && altCode(character, charset);
        if (key) strokes.push(key);
        else if (code) strokes.push({ alt: [...code].map(digit => NUMPAD_DIGITS[digit]), code: Number(code) });
        else for (const part of plainText(character)) strokes.push(KEYS.get(part));
    }
    return strokes;
}
