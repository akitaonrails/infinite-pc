import {
    BEIGE, BEIGE_DARK, BLACK, BLACK_DARK, GREY, GREY_DARK, addBox, addDisc, addLedDisplay, addRoundedBox, material,
} from '../primitives.js';
import {
    addCdDrive, addCdStack, addDiskStack, addFloppyDrive35, addFloppyDrive525, addKeyboard, addLed, addMonitor, addMouse,
    addMug, addVents,
} from '../parts.js';
import { addBadge, compaqLogo, lettering, packardBellLogo, slots } from '../badges.js';

const LED_AMBER = '#ffb800';
const RED = '#e8315a';

// Amstrad PC1512: a grey drive panel in a deep white frame, above a strip with the name.
export function buildAmstrad(model, station) {
    const color = '#eae6d8';
    const dark = '#b9b5a8';
    const front = 1.52;
    addRoundedBox(model, [5.2, 1.45, 4.1], 0.1, material(color), 0, 0.92, -0.55);
    addBox(model, [4.7, 0.22, 3.8], material(dark), 0, 0.12, -0.55);
    addBox(model, [4.7, 0.95, 0.04], material('#a9a9a6'), 0, 1.06, front - 0.01);
    addFloppyDrive525(model, -1.1, 0.98, front + 0.01);
    addBox(model, [1.55, 0.52, 0.04], material('#d9d5c6'), -1.1, 0.98, front + 0.02);
    addBox(model, [1.3, 0.07, 0.03], material('#111'), -1.1, 1, front + 0.05);
    addBox(model, [0.3, 0.12, 0.08], material(color), -1.2, 1.1, front + 0.06);
    addBox(model, [2, 0.6, 0.05], material(BLACK), 1.05, 0.98, front + 0.01);
    addBox(model, [1.8, 0.1, 0.03], material('#0a0a0c'), 1.05, 0.98, front + 0.04);
    addLed(model, station, -2.1, 1.4, front + 0.02, '#ff3b30');
    addBadge(model, lettering('AMSTRAD', { color: '#3a3a3a', weight: 800 }), [0.9, 0.17], -1.9, 0.44, front);
    addBadge(model, lettering('PC 1512'), [0.62, 0.17], 1.75, 0.44, front);
    // Four colored bars on the name strip.
    ['#d8322a', '#e8a51c', '#2f9a4c', '#2b5fc0'].forEach((bar, i) => {
        addBox(model, [0.2, 0.11, 0.03], material(bar), -1.1 + i * 0.22, 0.44, front - 0.01);
    });

    addMonitor(model, station, 0, 1.65, 0.7, {
        color, darkColor: dark, logo: { size: [0.62, 0.12], draw: lettering('AMSTRAD', { color: '#3a3a3a', weight: 800 }) },
    });
    addKeyboard(model, -0.2, 3.1, { color, functionKeys: true, keyColor: '#fbf9f0', darkKeyColor: '#b4b5b4' });
    addMouse(model, 3.2, 3, color, '#8b8a80');
    addDiskStack(model, -3.6, 2.6, { size: 1.05 });
}

// Packard Bell Legend: a slim white desktop with grooves along its lower edge.
export function buildLegend(model, station) {
    const color = '#ebe7da';
    const dark = '#bfbbac';
    const front = 1.5;
    addRoundedBox(model, [5, 1.3, 4.1], 0.12, material(color), 0, 0.76, -0.55);
    addBox(model, [4.8, 0.1, 3.9], material('#7d7a70'), 0, 0.05, -0.55);
    addBadge(model, packardBellLogo, [1.15, 0.18], -1.65, 1.14, front);
    addBadge(model, lettering('LEGEND 386SX', { color: '#5d5a52' }), [0.75, 0.1], -1.85, 0.93, front);
    addVents(model, 4.7, 0, 0.42, front, 3, dark);
    addBox(model, [1.7, 0.86, 0.04], material(dark), 1.4, 0.94, front - 0.01);
    addFloppyDrive525(model, 1.4, 1.1, front + 0.01);
    addFloppyDrive35(model, 1.4, 0.68, front + 0.01, color);
    addRoundedBox(model, [0.34, 0.2, 0.08], 0.08, material('#f8f5ec'), 0.08, 1.12, front);
    addRoundedBox(model, [0.34, 0.2, 0.08], 0.08, material('#f8f5ec'), -0.36, 1.12, front);
    addLed(model, station, 0.08, 0.86, front);
    addLed(model, station, -0.36, 0.86, front, LED_AMBER);

    addMonitor(model, station, 0, 1.42, 0.7, {
        color, darkColor: dark, logo: { size: [0.78, 0.13], draw: packardBellLogo },
    });
    addKeyboard(model, -0.2, 3.1, { color, functionKeys: true, keyColor: '#fbf9f0', darkKeyColor: '#bfbbac' });
    addMouse(model, 3.2, 3, color, dark);
    addDiskStack(model, -3.6, 2.6, { size: 0.8, count: 8 });
}

function addOpenCaseInterior(model, x, height) {
    addBox(model, [0.04, height - 0.5, 3.3], material('#12633f'), x - 1, height / 2 + 0.08, -0.6);
    ['#0e8a55', '#0e8a55', '#1b4fc0', '#0e8a55'].forEach((color, i) => {
        addBox(model, [0.12, 0.5, 1.6], material(color), x - 1.05, 0.7 + i * 0.62, -1);
    });
    addBox(model, [0.1, 0.7, 0.7], material('#c9c9c9'), x - 1.05, 2.7, 0.5);
}

// A home-built clone with a turbo display, run with one side panel off.
export function buildClone(model, station) {
    const { mhz, cdDrive } = station.exhibit.look.options;
    const height = 4;
    const x = 2.95;
    const front = 1.42;
    addRoundedBox(model, [1.95, height, 3.9], 0.08, material(BEIGE), x, height / 2 + 0.08, -0.55);
    addBox(model, [2.1, 0.1, 3.6], material(BEIGE_DARK), x, 0.05, -0.5);
    if (cdDrive) addCdDrive(model, x, 3.65, front);
    else addBox(model, [1.55, 0.44, 0.04], material(BEIGE_DARK), x, 3.65, front);
    addFloppyDrive525(model, x, 3.13, front);
    addFloppyDrive35(model, x, 2.61, front + 0.01, BEIGE);
    addBox(model, [0.7, 0.36, 0.05], material('#1a0505'), x - 0.35, 2.11, front);
    addLedDisplay(model, mhz, x - 0.35, 2.11, front + 0.04);
    addBox(model, [0.22, 0.18, 0.1], material('#fff'), x + 0.45, 2.11, front);
    addDisc(model, 0.16, 0.1, material(RED), x + 0.5, 1.69, front + 0.03);
    addLed(model, station, x - 0.5, 1.75, front + 0.02);
    addLed(model, station, x - 0.5, 1.59, front + 0.02, LED_AMBER);
    addVents(model, 1.3, x, 1.37, front, 9);
    addOpenCaseInterior(model, x, height);

    addMonitor(model, station, -0.55, 0, 0.55);
    addKeyboard(model, -0.6, 3, { functionKeys: true });
    addMouse(model, 2.6, 3);
    addDiskStack(model, -3.6, 2.6, { size: 0.8, count: 14 });
    if (cdDrive) addCdStack(model, -3.5, 1.4);
}

// A server closet: two Compaq ProLiant generations and two network switches in one rack.
export function buildRack(model, station) {
    const x = 2.75;
    const frame = material(BLACK_DARK);
    for (const side of [-1.35, 1.35]) {
        for (const z of [1.2, -2.2]) addBox(model, [0.14, 5.6, 0.14], frame, x + side, 2.8, z);
    }
    addBox(model, [2.9, 0.14, 3.6], frame, x, 5.6, -0.5);
    addBox(model, [2.9, 0.14, 3.6], frame, x, 0.12, -0.5);

    const server = '#d9d6cb';
    const addUnit = (y, height, color) => addBox(model, [2.6, height, 3.2], material(color), x, y + 0.05, -0.45);
    // Two Compaq ProLiant rack servers with hot-swap drives, over a pair of slimmer ones.
    [0.42, 0.98].forEach(y => {
        addUnit(y, 0.5, server);
        addBadge(model, compaqLogo, [0.46, 0.11], x - 0.95, y + 0.17, 1.17);
        addBadge(model, slots(18, { color: '#5a6170' }), [1.1, 0.24], x - 0.1, y + 0.05, 1.17);
        addLed(model, station, x + 0.75, y + 0.1, 1.17);
        addLed(model, station, x + 0.95, y + 0.1, 1.17, '#39a8ff');
    });
    [1.95, 3.42].forEach(y => {
        addUnit(y, 1.35, server);
        addBadge(model, compaqLogo, [0.6, 0.14], x - 0.9, y + 0.6, 1.17);
        addBadge(model, lettering('ProLiant', { italic: true }), [0.42, 0.12], x + 0.95, y + 0.6, 1.17);
        addVents(model, 2.2, x, y + 0.45, 1.17, 3, '#8d8a80');
        for (let bay = 0; bay < 6; bay++) {
            addBox(model, [0.34, 0.66, 0.06], material('#3b404c'), x - 1.02 + bay * 0.41, y - 0.18, 1.17);
            addLed(model, station, x - 1.02 + bay * 0.41, y - 0.42, 1.21);
        }
    });
    for (const y of [4.5, 5]) {
        addUnit(y, 0.4, '#3f6f9c');
        for (let port = 0; port < 8; port++) {
            addLed(model, station, x - 0.9 + port * 0.25, y + 0.05, 1.17, port % 3 ? undefined : LED_AMBER);
        }
    }

    addMonitor(model, station, -1.1, 0, 0.55, {
        color: GREY, darkColor: GREY_DARK, logo: { size: [0.62, 0.15], draw: compaqLogo },
    });
    addKeyboard(model, -1.1, 3, { color: GREY, functionKeys: true, keyColor: '#fff', darkKeyColor: '#b4b8c0' });
    addMug(model, -3.7, 2.4, '#12a35a');
}
