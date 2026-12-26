import * as THREE from 'three';
import { BLACK, BLACK_DARK, addBox, addDisc, addMesh, addRoundedBox, material, sharedGeometry } from '../primitives.js';
import {
    addCdDrive, addCdStack, addDiskStack, addFloppyDrive35, addFloppyDrive525, addKeyboard, addLed, addMonitor, addMouse,
    addMug, addScreen, addSpeaker, addVents,
} from '../parts.js';
import { addBadge, compaqLogo, lettering, slots } from '../badges.js';

const SHELL = '#e0d7bd';
const SHELL_DARK = '#b5aa8d';
const PALE = '#e8e5da';
const PALE_DARK = '#b9b6aa';
const logo = { size: [0.62, 0.15], draw: compaqLogo };
const keys = { keyColor: '#f3efe2', darkKeyColor: '#b5ae99' };

// Compaq Portable: a sewing-machine case with the screen and two upright drives behind a black panel.
export function buildCompaqPortable(model, station) {
    addRoundedBox(model, [6, 3, 3.6], 0.12, material(SHELL), 0, 1.55, -0.5);
    addBox(model, [5.4, 2.45, 0.1], material(BLACK_DARK), 0, 1.55, 1.3);
    addBox(model, [0.74, 0.24, 0.03], material('#e9e4d4'), -2.27, 2.55, 1.36);
    addBadge(model, compaqLogo, [0.62, 0.16], -2.27, 2.55, 1.375);
    addVents(model, 0.62, -2.3, 2.25, 1.36, 9, '#3a3f4a');
    addDisc(model, 0.13, 0.12, material('#3a3f4a'), -2.3, 0.95, 1.38);
    addDisc(model, 0.13, 0.12, material('#3a3f4a'), -2.3, 0.6, 1.38);
    const bezelHole = { width: 2.36, height: 1.77, y: 0 };
    addRoundedBox(model, [2.75, 2.3, 0.25], 0.1, material('#34363c'), -0.5, 1.55, 1.42, bezelHole);
    addScreen(model, station, 2.46, 1.86, -0.5, 1.55, 1.43, 0.06);
    for (const x of [1.34, 2.08]) {
        addBox(model, [0.64, 2.25, 0.08], material(BLACK), x, 1.55, 1.37);
        addBox(model, [0.07, 1.75, 0.03], material('#000'), x + 0.06, 1.55, 1.42);
        addBox(model, [0.4, 0.14, 0.12], material('#4b505c'), x + 0.06, 1.62, 1.46);
        addLed(model, station, x - 0.2, 0.62, 1.42, '#ff3b30');
    }
    addBox(model, [2, 0.16, 0.3], material(BLACK), 0, 3.35, -0.5);
    for (const x of [-1, 1]) addBox(model, [0.2, 0.35, 0.3], material(BLACK), x, 3.18, -0.5);

    addKeyboard(model, 0, 3, { color: SHELL, width: 5.7, keyColor: '#efe3bd', darkKeyColor: '#a8a07a' });
    addDiskStack(model, -3.9, 2.2, { size: 1.05, count: 4 });
    addMug(model, 3.8, 2, '#2b6cf0');
}

function addCompaqDesk(model, station, monitorY, colors = {}) {
    const { color = SHELL, darkColor = SHELL_DARK } = colors;
    addMonitor(model, station, 0, monitorY, 0.7, { color, darkColor, logo });
    addKeyboard(model, -0.2, 3.1, { color, functionKeys: true, ...keys });
    addMouse(model, 3.2, 3, color, darkColor);
}

// Compaq Deskpro 386, 1986: a tan drive panel set into a raised frame.
export function buildDeskpro386(model, station) {
    const front = 1.52;
    addRoundedBox(model, [5.8, 1.7, 4.2], 0.12, material(PALE), 0, 0.95, -0.6);
    addBox(model, [5.4, 0.12, 4], material('#77736a'), 0, 0.06, -0.6);
    addBox(model, [5.4, 1.25, 0.04], material('#c2b698'), 0, 0.98, front - 0.01);
    addBadge(model, compaqLogo, [0.95, 0.2], -2.05, 1.38, front + 0.02);
    addBadge(model, lettering('DESKPRO 386'), [0.85, 0.13], -2.1, 1.17, front + 0.02);
    addVents(model, 1.4, -1.85, 0.94, front + 0.02, 5, '#8f8467');
    addDisc(model, 0.13, 0.06, material(BLACK), -0.98, 1.3, front + 0.02);
    addFloppyDrive525(model, 0.05, 1.26, front + 0.02);
    addBox(model, [1.55, 0.5, 0.05], material(SHELL), 0.05, 0.7, front + 0.02);
    addFloppyDrive35(model, 0.05, 0.7, front + 0.05, SHELL);
    for (const y of [1.26, 0.7]) {
        addBox(model, [1.6, 0.5, 0.05], material(SHELL), 1.78, y, front + 0.02);
        addBadge(model, slots(20, { rows: 2 }), [1.35, 0.26], 1.78, y, front + 0.06);
        addLed(model, station, 1.08, y - 0.18, front + 0.05);
    }
    addCompaqDesk(model, station, 1.8, { color: PALE, darkColor: PALE_DARK });
    addDiskStack(model, -3.8, 2.6, { size: 0.8, count: 8 });
}

function addPillBadge(model, text, x, y, z, width = 1.2) {
    addRoundedBox(model, [width, 0.34, 0.05], 0.16, material('#8a806a'), x, y, z);
    addRoundedBox(model, [width - 0.06, 0.28, 0.06], 0.13, material('#eae4d0'), x, y, z + 0.01);
    addBadge(model, compaqLogo, [width * 0.6, 0.13], x, y + 0.05, z + 0.05);
    addBadge(model, lettering(text), [width * 0.55, 0.075], x, y - 0.075, z + 0.05);
}

// Compaq Deskpro 386s, 1988: an oval name plate, three stacked bays, and a recessed power switch.
export function buildDeskpro386s(model, station) {
    const front = 1.48;
    addRoundedBox(model, [5, 1.5, 4.1], 0.06, material(SHELL), 0, 0.85, -0.6);
    addBox(model, [4.8, 0.12, 3.9], material('#77705c'), 0, 0.06, -0.6);
    addPillBadge(model, 'DESKPRO 386s', -1.55, 0.98, front);
    addBox(model, [1.72, 1.24, 0.04], material('#9c927a'), 0.35, 0.9, front - 0.01);
    addBox(model, [1.6, 0.36, 0.06], material(SHELL), 0.35, 1.31, front + 0.01);
    addBox(model, [1.3, 0.05, 0.03], material('#111'), 0.35, 1.31, front + 0.05);
    addFloppyDrive35(model, 0.35, 0.9, front + 0.02, SHELL);
    addBox(model, [1.6, 0.36, 0.06], material(SHELL), 0.35, 0.49, front + 0.01);
    addLed(model, station, 0.95, 0.42, front + 0.05);
    addBox(model, [0.62, 0.5, 0.04], material('#8a806a'), 1.9, 0.98, front);
    addBox(model, [0.36, 0.24, 0.12], material('#4b463a'), 1.9, 0.98, front + 0.03);
    addBadge(model, slots(40, { color: '#8f8467' }), [4.6, 0.14], 0, 0.21, front + 0.01);
    addCompaqDesk(model, station, 1.6);
    addDiskStack(model, -3.6, 2.6, { size: 0.8, count: 8 });
}

// Compaq Presario CDS 500 series: monitor, speakers, floppy, and CD-ROM in one case.
export function buildPresarioCds(model, station) {
    const color = '#e6dfc9';
    const dark = '#bdb49a';
    addRoundedBox(model, [3.92, 1.5, 3.2], 0.14, material(color), 0, 0.8, -0.72);
    addBox(model, [3.7, 0.1, 3], material('#77705c'), 0, 0.05, -0.75);
    const front = 0.9;
    for (const x of [-1.6, 1.6]) {
        addRoundedBox(model, [0.56, 0.95, 0.06], 0.08, material('#8d95a0'), x, 0.95, front);
        addBadge(model, slots(10, { rows: 12, color: '#5a616b', fill: 0.5 }), [0.44, 0.8], x, 0.95, front + 0.04);
    }
    addFloppyDrive35(model, -0.78, 1.2, front, color);
    addCdDrive(model, 0.48, 1.06, front, color);
    addBadge(model, compaqLogo, [0.6, 0.14], -0.72, 0.84, front + 0.01);
    addBadge(model, lettering('PRESARIO CDS 524'), [0.62, 0.08], -0.71, 0.7, front + 0.01);
    addBox(model, [3.7, 0.03, 0.03], material('#8a806a'), 0, 0.46, front);

    addMonitor(model, station, 0, 1.12, 0.55, { scale: 1.06, color, darkColor: dark, foot: false });
    addKeyboard(model, -0.2, 3, { color, functionKeys: true, ...keys });
    addMouse(model, 3.2, 3, color, dark);
    addCdStack(model, -3.5, 2.4);
}

// Compaq ProLiant 2000, 1993: a smoked door over the drive bays of a server tower.
export function buildProLiant(model, station) {
    const x = 3;
    const front = 1.47;
    addRoundedBox(model, [2.5, 5.2, 4.1], 0.08, material(PALE), x, 2.85, -0.6);
    addBox(model, [2.9, 0.22, 4.2], material(PALE_DARK), x, 0.12, -0.5);
    addBadge(model, compaqLogo, [0.72, 0.17], x - 0.72, 5.12, front);
    addBadge(model, lettering('ProLiant', { italic: true }), [0.5, 0.14], x + 0.75, 5.12, front);
    addBox(model, [2.2, 0.025, 0.03], material('#9a968a'), x, 4.9, front);
    addRoundedBox(model, [1.95, 3.3, 0.1], 0.05, material('#2a2024', 0.3), x, 2.62, front);
    for (let i = 0; i < 5; i++) addBox(model, [1.7, 0.4, 0.03], material('#3c3035', 0.35), x, 3.96 - i * 0.48, front + 0.05);
    for (const y of [3.96, 3.48]) addLed(model, station, x - 0.7, y - 0.1, front + 0.08);
    addVents(model, 1.7, x, 1.6, front + 0.06, 6, '#54474d');
    addDisc(model, 0.09, 0.05, material('#c9c9c9'), x + 0.85, 4.5, front + 0.02);
    addLed(model, station, x - 0.9, 4.62, front + 0.01);
    addLed(model, station, x - 0.7, 4.62, front + 0.01, '#ffb800');

    addMonitor(model, station, -0.75, 0, 0.55, { scale: 1.1, color: PALE, darkColor: PALE_DARK, logo });
    addKeyboard(model, -0.85, 3, { color: PALE, functionKeys: true, ...keys });
    addMouse(model, 2.4, 3.1, PALE, PALE_DARK);
    addMug(model, -3.7, 2.3, '#ffb800');
}

// Compaq Deskpro EP and EN, 1999: a flared vent at one end and drive bays set into the other.
export function buildDeskproEn(model, station) {
    const front = 1.58;
    addRoundedBox(model, [5.4, 1.4, 4.2], 0.14, material(PALE), 0, 0.78, -0.55);
    addBox(model, [5.1, 0.1, 4], material('#77756e'), 0, 0.05, -0.55);
    addRoundedBox(model, [1.3, 1.2, 0.16], 0.12, material('#efece2'), -1.95, 0.8, front);
    addVents(model, 0.72, -1.72, 1.24, front + 0.08, 9, '#a9a69a');
    addBadge(model, compaqLogo, [0.78, 0.18], -0.72, 0.62, front - 0.02);
    addBadge(model, lettering('DESKPRO'), [0.55, 0.12], -0.83, 0.44, front - 0.02);
    addDisc(model, 0.14, 0.07, material('#cfccc0'), 0.15, 0.98, front - 0.02);
    addLed(model, station, 0.15, 0.7, front - 0.02);
    addLed(model, station, 0.15, 0.56, front - 0.02, '#ffb800');
    addBox(model, [1.85, 1.1, 0.04], material('#a9a69a'), 1.55, 0.8, front - 0.03);
    addFloppyDrive35(model, 1.55, 1.16, front, PALE);
    addCdDrive(model, 1.55, 0.72, front, PALE);
    addCompaqDesk(model, station, 1.48, { color: PALE, darkColor: PALE_DARK });
    addMug(model, -3.5, 2.4, '#fff');
}

function pillGeometry(width, height, depth) {
    return sharedGeometry(`pill ${[width, height, depth]}`, () => {
        const shape = new THREE.Shape();
        const half = width / 2;
        const shoulder = height / 2 - 0.55;
        shape.moveTo(-half, -shoulder);
        shape.lineTo(-half, shoulder);
        shape.quadraticCurveTo(-half, height / 2, 0, height / 2);
        shape.quadraticCurveTo(half, height / 2, half, shoulder);
        shape.lineTo(half, -shoulder);
        shape.quadraticCurveTo(half, -height / 2, 0, -height / 2);
        shape.quadraticCurveTo(-half, -height / 2, -half, -shoulder);
        return new THREE.ExtrudeGeometry(shape, { depth, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 14 });
    });
}

// Compaq Presario 5000, 2000: a translucent blue face with curved ends in a pale frame.
export function buildPresario5000(model, station) {
    const color = '#dfe3ea';
    const blue = '#2a3a9c';
    const x = 2.95;
    const front = 1.62;
    addMesh(model, pillGeometry(2.25, 4.75, 3.7), material(color, 0.4), x, 2.45, -2.35);
    addBox(model, [1.7, 0.16, 3.4], material('#9aa1ad'), x, 0.08, -0.6);
    addMesh(model, pillGeometry(1.92, 4.35, 0.16), material(blue, 0.22), x, 2.45, 1.4);
    addBox(model, [1.62, 1.5, 0.04], material('#1b2255'), x, 3.35, front - 0.01);
    addCdDrive(model, x, 3.83, front + 0.02, color);
    addCdDrive(model, x, 3.34, front + 0.02, color);
    addFloppyDrive35(model, x - 0.18, 2.86, front + 0.02, color);
    addDisc(model, 0.24, 0.1, material(color, 0.3), x, 2.28, front);
    addDisc(model, 0.13, 0.13, material('#c9f07a', 0.3), x, 2.28, front + 0.01);
    addLed(model, station, x, 1.92, front, '#7fe0ff');
    addBadge(model, lettering('COMPAQ', { color: '#f2f5fb', weight: 800 }), [0.82, 0.19], x, 1.45, front + 0.02);
    addBadge(model, lettering('Presario', { color: '#c9d4f2', italic: true }), [0.52, 0.14], x, 1.22, front + 0.02);

    addMonitor(model, station, -0.55, 0, 0.55, { scale: 1.1, color, darkColor: blue, logo });
    addSpeaker(model, -3.35, 0.4, color, 1.9);
    addKeyboard(model, -0.7, 3.05, { color, functionKeys: true, keyColor: '#fff', darkKeyColor: '#8fa3dd' });
    addMouse(model, 3, 3.1, color, blue);
    addCdStack(model, -3.6, 2.5);
}
