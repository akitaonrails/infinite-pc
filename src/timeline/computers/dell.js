import { addBox, addDisc, addRoundedBox, material } from '../primitives.js';
import {
    addCdDrive, addCdStack, addDiskStack, addFloppyDrive35, addKeyboard, addLed, addMonitor, addMouse, addMug, addSpeaker,
    addVents,
} from '../parts.js';
import { addBadge, dellLogo, lettering, slots } from '../badges.js';

const SHELL = '#e0d7c0';
const SHELL_DARK = '#b4aa90';
const GREY_BAY = '#9d9785';
const logo = { size: [0.46, 0.15], draw: dellLogo('#3d3a35') };
const keys = { keyColor: '#f3efe2', darkKeyColor: '#b8b09a' };

function addIntelSticker(model, x, y, z) {
    addDisc(model, 0.13, 0.03, material('#c8321f'), x, y, z);
    addDisc(model, 0.095, 0.035, material('#f4efe2'), x, y, z);
}

// Dell Dimension, 1993: a plain left panel, a raised column with the power button, and grey bays.
export function buildDimensionDesktop(model, station) {
    const front = 1.52;
    addRoundedBox(model, [5.5, 1.75, 4.2], 0.06, material(SHELL), 0, 0.98, -0.6);
    addBox(model, [5.3, 0.12, 4], material('#77705c'), 0, 0.06, -0.6);
    addIntelSticker(model, -2.4, 1.55, front);
    addBox(model, [1.5, 0.16, 0.03], material('#6d6858'), -1.72, 1.24, front);
    addBadge(model, lettering('DIMENSION 466DX2', { color: '#f2eee0' }), [1.2, 0.1], -1.72, 1.24, front + 0.03);
    addRoundedBox(model, [0.95, 1.66, 0.2], 0.05, material(SHELL), -0.12, 0.98, front);
    addBadge(model, dellLogo('#3d3a35'), [0.42, 0.14], -0.12, 1.52, front + 0.11);
    addDisc(model, 0.12, 0.06, material('#f4efe2'), -0.12, 1.18, front + 0.11);
    addLed(model, station, -0.12, 0.92, front + 0.1);
    addLed(model, station, -0.12, 0.78, front + 0.1, '#ffb800');
    addBox(model, [1.86, 1.5, 0.04], material(GREY_BAY), 1.4, 0.98, front);
    for (const y of [1.44, 0.95, 0.47]) addBox(model, [1.72, 0.42, 0.05], material('#b5ae9b'), 1.4, y, front + 0.02);
    addFloppyDrive35(model, 1.4, 1.44, front + 0.05, '#b5ae9b');
    addBox(model, [0.14, 0.24, 0.07], material('#c9c9c9'), 2.54, 1.36, front);

    addMonitor(model, station, 0, 1.86, 0.7, { color: SHELL, darkColor: SHELL_DARK, logo });
    addKeyboard(model, -0.2, 3.1, { color: SHELL, functionKeys: true, ...keys });
    addMouse(model, 3.2, 3, SHELL, SHELL_DARK);
    addDiskStack(model, -3.7, 2.6, { size: 0.8, count: 10 });
}

// Dell OptiPlex, mid-1990s: a low case with rows of small vent holes and a notch in its lower edge.
export function buildOptiPlex(model, station) {
    const front = 1.52;
    addRoundedBox(model, [5.5, 1.4, 4.2], 0.07, material(SHELL), 0, 0.82, -0.6);
    addBox(model, [5.3, 0.14, 4], material('#5d584b'), 0, 0.07, -0.6);
    addBox(model, [0.95, 0.12, 0.05], material('#2f3a5c'), -1.3, 1.42, front - 0.01);
    addBadge(model, lettering('OptiPlex GXpro', { color: '#eef0f6' }), [0.75, 0.085], -1.28, 1.42, front + 0.03);
    addBadge(model, dellLogo('#3d3a35'), [0.6, 0.2], -1.72, 1.08, front);
    for (const y of [0.76, 0.56, 0.36]) addBadge(model, slots(8, { fill: 0.3 }), [1.7, 0.06], -1.3, y, front);
    addIntelSticker(model, -0.12, 0.42, front);
    addDisc(model, 0.12, 0.07, material('#f4efe2'), 0.4, 1.08, front);
    addLed(model, station, 0.4, 0.8, front);
    addDisc(model, 0.07, 0.05, material('#f4efe2'), 0.4, 0.58, front);
    addBox(model, [1.82, 1.14, 0.04], material('#8b8573'), 1.6, 0.84, front - 0.01);
    addFloppyDrive35(model, 1.6, 1.2, front + 0.02, '#b5ae9b');
    addCdDrive(model, 1.6, 0.76, front + 0.02, '#c9c1ac');

    addMonitor(model, station, 0, 1.52, 0.7, { scale: 1.12, color: SHELL, darkColor: SHELL_DARK, logo });
    addKeyboard(model, -0.2, 3.1, { color: SHELL, functionKeys: true, ...keys });
    addMouse(model, 3.2, 3, SHELL, SHELL_DARK);
    addMug(model, -3.5, 2.3, '#12a35a');
}

// Dell Dimension XPS, late 1990s: a tower with a raised spine flanked by cooling fins.
export function buildDimensionTower(model, station) {
    const x = 2.95;
    const front = 1.42;
    addRoundedBox(model, [2.05, 5, 3.9], 0.12, material(SHELL), x, 2.58, -0.55);
    addBox(model, [2.2, 0.12, 4.1], material(SHELL_DARK), x, 0.06, -0.5);
    addBox(model, [0.62, 0.09, 0.06], material('#2f3a5c'), x - 0.1, 5, front);
    addCdDrive(model, x, 4.65, front + 0.01, SHELL);
    for (const y of [4.14, 3.65]) addBox(model, [1.55, 0.44, 0.05], material('#d3c9b0'), x, y, front + 0.01);
    addFloppyDrive35(model, x, 3.2, front + 0.02, SHELL);
    addVents(model, 1.8, x, 2.52, front + 0.01, 22, SHELL_DARK);
    addRoundedBox(model, [1, 2.65, 0.16], 0.1, material(SHELL), x, 1.5, front + 0.04);
    addBadge(model, dellLogo('#3d3a35'), [0.5, 0.17], x, 2.62, front + 0.14);
    addDisc(model, 0.13, 0.07, material('#f4efe2'), x, 2.25, front + 0.12);
    addLed(model, station, x, 1.98, front + 0.12);
    addLed(model, station, x, 1.84, front + 0.12, '#ffb800');
    addIntelSticker(model, x - 0.28, 0.45, front + 0.12);

    addMonitor(model, station, -0.55, 0, 0.55, { scale: 1.16, color: SHELL, darkColor: SHELL_DARK, logo });
    addKeyboard(model, -0.6, 3, { color: SHELL, functionKeys: true, ...keys });
    addMouse(model, 2.6, 3, SHELL, SHELL_DARK);
    addSpeaker(model, -3.35, 0.4, SHELL);
    addCdStack(model, -3.6, 2.5);
}
