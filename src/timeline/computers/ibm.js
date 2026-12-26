import { BLACK, BLACK_DARK, addBox, addCylinder, addDisc, addRoundedBox, material } from '../primitives.js';
import {
    addCdDrive, addCdStack, addDiskStack, addFloppyDrive35, addFloppyDrive525, addKeyboard, addLed, addMonitor, addMouse,
    addMug, addVents,
} from '../parts.js';
import { addBadge, ibmLogo, ibmOval, ibmPlate, lettering, slots } from '../badges.js';

const SHELL = '#e2dac2';
const SHELL_DARK = '#b9af96';
const PS2 = '#e4dfcf';
const PS2_DARK = '#b7b2a3';
const LED_RED = '#ff3b30';
const EJECT_BLUE = '#2f6fa8';

const plate = { size: [0.3, 0.3], draw: ibmPlate };
const oval = { size: [0.42, 0.26], draw: ibmOval };

// IBM PC 5150 and XT 5160: vents under the name plate, and two full-height bays in a black panel.
export function buildIbmPc(model, station) {
    const { hardDisk } = station.exhibit.look.options;
    const front = 1.47;
    addRoundedBox(model, [5.4, 1.5, 4.1], 0.08, material(SHELL), 0, 0.82, -0.6);
    addBox(model, [5.1, 0.1, 3.9], material(BLACK), 0, 0.05, -0.6);
    addBox(model, [3.45, 1.2, 0.05], material(BLACK_DARK), 0.8, 0.84, front - 0.02);
    addFloppyDrive525(model, -0.05, 0.84, front, { fullHeight: true });
    if (hardDisk) {
        addBox(model, [1.62, 1.08, 0.08], material(BLACK), 1.65, 0.84, front);
        addLed(model, station, 1.55, 0.5, front + 0.05, LED_RED);
    } else {
        addFloppyDrive525(model, 1.65, 0.84, front, { fullHeight: true });
    }
    addBadge(model, ibmPlate, [0.4, 0.4], -2.2, 1.24, front - 0.02);
    addBadge(model, lettering(hardDisk ? 'Personal Computer XT' : 'Personal Computer', { weight: 500 }),
        [0.85, 0.1], -1.5, 1.1, front - 0.02);
    addBadge(model, slots(14), [1.4, 0.5], -1.76, 0.66, front - 0.02);
    // The paddle switch is on the right side of the case.
    addBox(model, [0.1, 0.35, 0.2], material('#d8322a'), 2.74, 0.75, -1.4);

    addMonitor(model, station, 0, 1.57, 0.75, { color: SHELL, darkColor: SHELL_DARK, knobs: true, logo: plate });
    addKeyboard(model, -0.1, 3.1, { color: SHELL, width: 4.5, keyColor: '#f0ead8', darkKeyColor: '#a7a192' });
    addDiskStack(model, -3.6, 2.6, { size: 1.05 });
    addMug(model, 3.4, 2.4, hardDisk ? '#12a35a' : '#e8315a');
}

// IBM PC AT 5170: a taller case with wide vents, a lock panel, and half-height drives on the right.
export function buildIbmAt(model, station) {
    const front = 1.52;
    addRoundedBox(model, [5.8, 1.75, 4.2], 0.06, material(SHELL), 0, 0.99, -0.6);
    addBox(model, [5.6, 0.14, 4], material(BLACK), 0, 0.07, -0.6);
    addBadge(model, ibmPlate, [0.36, 0.36], -2.5, 1.52, front);
    addBox(model, [1.05, 0.3, 0.04], material(BLACK), -1.45, 1.52, front - 0.01);
    addDisc(model, 0.08, 0.05, material('#c9c9c9'), -1.8, 1.52, front + 0.02);
    addLed(model, station, -1.4, 1.52, front + 0.02);
    addLed(model, station, -1.15, 1.52, front + 0.02, LED_RED);
    addBadge(model, slots(32), [3.4, 0.62], -1, 0.84, front);
    addBox(model, [1.72, 1.24, 0.04], material('#8b8778'), 1.86, 1.16, front - 0.01);
    addFloppyDrive525(model, 1.86, 1.46, front + 0.02);
    addBox(model, [1.55, 0.52, 0.07], material(BLACK), 1.86, 0.88, front + 0.02);
    addBox(model, [0.24, 0.1, 0.06], material(EJECT_BLUE), 2.35, 0.78, front + 0.06);

    addMonitor(model, station, 0, 1.86, 0.75, { color: SHELL, darkColor: SHELL_DARK, knobs: true, logo: plate });
    addKeyboard(model, -0.2, 3.1, { color: SHELL, width: 4.6, keyColor: '#f0ead8', darkKeyColor: '#a7a192' });
    addMouse(model, 3.3, 3, SHELL, SHELL_DARK);
    addDiskStack(model, -3.7, 2.6, { size: 1.05 });
}

function addPs2Floppy(model, x, y, z) {
    addFloppyDrive35(model, x, y, z, PS2);
    addBox(model, [0.24, 0.1, 0.07], material(EJECT_BLUE), x + 0.38, y - 0.09, z + 0.04);
}

function addPs2Desk(model, station, monitorY, x = 0) {
    addMonitor(model, station, x, monitorY, 0.7, { color: PS2, darkColor: '#77766f', logo: oval });
    addKeyboard(model, x - 0.2, 3.1, { color: PS2, functionKeys: true, keyColor: '#f4f1e6', darkKeyColor: '#a5a49b' });
    addMouse(model, 3.2, 3.1, PS2, PS2_DARK);
}

// IBM PS/2 desktops: a low case with a horizontal seam, blue eject button, and a white power switch.
export function buildPs2Desktop(model, station) {
    const { fullWidthVents } = station.exhibit.look.options;
    const front = 1.5;
    addRoundedBox(model, [5.1, 1.2, 4], 0.05, material(PS2), 0, 0.68, -0.5);
    addBox(model, [4.9, 0.1, 3.8], material('#6f6d64'), 0, 0.05, -0.5);
    const seam = material('#8a877a');
    addBox(model, [5, 0.025, 0.03], seam, 0, 0.56, front);
    for (const x of [-0.85, 0.55, 1.85]) addBox(model, [0.025, 0.62, 0.03], seam, x, 0.88, front);
    addBadge(model, ibmOval, [0.46, 0.3], -2.1, 0.92, front + 0.02);
    addPs2Floppy(model, -0.15, 0.9, front);
    if (fullWidthVents) addBadge(model, slots(52), [4.6, 0.26], 0, 0.34, front + 0.02);
    else addBadge(model, slots(12), [0.95, 0.2], 1.2, 0.72, front + 0.02);
    addBox(model, [0.24, 0.32, 0.12], material('#f6f3ea'), 2.2, 0.92, front + 0.02);
    addLed(model, station, 1.62, 1.04, front + 0.01);

    addPs2Desk(model, station, 1.28);
    addDiskStack(model, -3.5, 2.6, { size: 0.8 });
}

// IBM PS/2 Model 60 and 80: a floor-standing tower on two feet, with slanted bays above a blank door.
export function buildPs2Tower(model, station) {
    const x = 3;
    const front = 1.42;
    addRoundedBox(model, [1.7, 5.4, 3.9], 0.05, material(PS2), x, 2.86, -0.55);
    for (const z of [0.95, -1.9]) addBox(model, [2.9, 0.14, 0.5], material(PS2_DARK), x, 0.07, z);
    addBox(model, [1.4, 0.55, 0.04], material(PS2_DARK), x, 5.1, front);
    addBox(model, [0.24, 0.3, 0.1], material('#f6f3ea'), x - 0.3, 5.1, front + 0.03);
    addLed(model, station, x + 0.3, 5.16, front + 0.03);
    addLed(model, station, x + 0.3, 5.02, front + 0.03, '#ffb800');
    for (const y of [4.45, 3.88]) {
        addBox(model, [1.4, 0.48, 0.04], material(PS2_DARK), x, y, front);
        addPs2Floppy(model, x, y, front + 0.03);
    }
    const seam = material('#8a877a');
    for (const side of [-0.68, 0.68]) addBox(model, [0.025, 1.6, 0.03], seam, x + side, 2.75, front);
    for (const y of [3.55, 1.95]) addBox(model, [1.38, 0.025, 0.03], seam, x, y, front);
    addBadge(model, ibmOval, [0.42, 0.27], x - 0.38, 1.68, front + 0.02);
    addBadge(model, slots(17, { rows: 2 }), [1.35, 0.66], x, 1.05, front + 0.02);

    addPs2Desk(model, station, 0, -0.7);
    addDiskStack(model, -3.7, 2.6, { size: 0.8 });
}

// IBM Aptiva minitower: a blue IBM stripe above a ribbed base.
export function buildAptiva(model, station) {
    const color = '#e6e1d2';
    const x = 2.95;
    const front = 1.42;
    addRoundedBox(model, [2, 4.3, 3.9], 0.14, material(color), x, 2.23, -0.55);
    addBox(model, [2.08, 0.1, 3.7], material('#8a877a'), x, 0.05, -0.5);
    addRoundedBox(model, [2.08, 0.16, 4.04], 0.06, material(color), x, 4.42, -0.52);
    addBox(model, [1.7, 1.16, 0.04], material('#a9a594'), x, 3.66, front);
    addCdDrive(model, x, 3.94, front + 0.02, color);
    addBox(model, [1.55, 0.44, 0.06], material(color), x, 3.4, front + 0.02);
    addFloppyDrive35(model, x - 0.15, 2.78, front + 0.01, color);
    addDisc(model, 0.13, 0.07, material('#f6f3ea'), x + 0.72, 2.62, front + 0.02);
    addLed(model, station, x + 0.4, 2.5, front + 0.02);
    addBadge(model, lettering('Aptiva', { italic: true, weight: 500, family: 'Georgia,serif' }),
        [0.55, 0.2], x - 0.55, 2.36, front + 0.03);
    addBox(model, [1.15, 0.13, 0.04], material('#2c4fa3'), x + 0.42, 1.52, front + 0.01);
    addBadge(model, ibmLogo('#2c4fa3'), [0.5, 0.21], x + 0.68, 1.78, front + 0.03);
    addBadge(model, slots(16, { color: '#9b9787' }), [1.9, 0.95], x, 0.78, front + 0.02);

    addMonitor(model, station, -0.55, 0, 0.55, { color, darkColor: '#b9b5a6', logo: oval });
    addKeyboard(model, -0.6, 3, { color, functionKeys: true, keyColor: '#f4f1e6', darkKeyColor: '#b9b5a6' });
    addMouse(model, 2.6, 3, color, '#8a877a');
    addCdStack(model, -3.5, 2.5);
}

// IBM Aptiva S: all black, with the drives in a console under the monitor and the rest in a tower.
export function buildAptivaS(model, station) {
    const shell = '#2b2b30';
    const dark = '#1a1a1e';
    const x = 3.05;
    const front = 1.32;
    addRoundedBox(model, [1.7, 4.5, 3.7], 0.1, material(shell), x, 2.3, -0.55);
    addBox(model, [1.8, 0.1, 3.5], material(BLACK_DARK), x, 0.05, -0.5);
    addRoundedBox(model, [1.62, 2.7, 0.14], 0.08, material('#34343a'), x, 3.05, front);
    for (const y of [3.9, 3.35]) addBox(model, [1.5, 0.03, 0.03], material(BLACK_DARK), x, y, front + 0.07);
    addBadge(model, ibmLogo('#c9ccd2'), [0.34, 0.14], x - 0.5, 4.15, front + 0.08);
    addBadge(model, lettering('Aptiva', { color: '#c9ccd2', italic: true, weight: 500, family: 'Georgia,serif' }),
        [0.42, 0.15], x - 0.45, 2.1, front + 0.08);
    addBox(model, [0.45, 0.28, 0.1], material('#45454c'), x + 0.5, 1.72, front + 0.03);
    for (let i = 0; i < 9; i++) addBox(model, [0.07, 1.35, 0.1], material('#34343a'), x - 0.72 + i * 0.18, 0.85, front);

    const consoleFront = 1.36;
    addRoundedBox(model, [4.3, 0.62, 2.8], 0.14, material(shell), -0.65, 0.36, -0.05);
    addCdDrive(model, -1.4, 0.38, consoleFront, '#3a3a41');
    addFloppyDrive35(model, 0.15, 0.38, consoleFront, '#3a3a41');
    addDisc(model, 0.13, 0.06, material('#8d95a5'), 1.12, 0.38, consoleFront);
    addLed(model, station, 0.88, 0.38, consoleFront);
    addCylinder(model, 0.62, 0.5, material(dark), -0.65, 0.75, -0.2);

    const scale = 1.02;
    const monitor = { x: -0.65, y: 0.75, z: 0.45 };
    addMonitor(model, station, monitor.x, monitor.y, monitor.z, {
        scale, color: shell, darkColor: dark, logo: { size: [0.34, 0.14], draw: ibmLogo('#c9ccd2') },
    });
    for (const side of [-1, 1]) {
        const speakerX = monitor.x + side * 2.22;
        addRoundedBox(model, [0.62, 2.7, 0.7], 0.08, material(dark), speakerX, monitor.y + 2.1, monitor.z - 0.1);
        addVents(model, 0.46, speakerX, monitor.y + 3.25, monitor.z + 0.26, 23, '#3c3c43');
    }
    addKeyboard(model, -0.8, 3.05, { color: shell, functionKeys: true, keyColor: '#3b3c43', darkKeyColor: '#2c2d33' });
    addMouse(model, 2.6, 3.1, shell, '#5a6170');
}
