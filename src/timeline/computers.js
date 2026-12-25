import {
    BEIGE,
    BEIGE_DARK,
    BLACK,
    BLACK_DARK,
    GREY,
    GREY_DARK,
    addBox,
    addDecal,
    addDisc,
    addLedDisplay,
    addRoundedBox,
    material,
} from './primitives.js';
import {
    addCdDrive,
    addCdStack,
    addDiskStack,
    addFloppyDrive35,
    addFloppyDrive525,
    addKeyboard,
    addLed,
    addMonitor,
    addMouse,
    addMug,
    addScreen,
    addSpeaker,
    addSunMouse,
    addVents,
} from './parts.js';

const LED_RED = '#ff3b30';
const LED_AMBER = '#ffb800';
const RED = '#e8315a';
const BLUE = '#2b6cf0';

function buildXt(model, station) {
    const { hardDisk, clone, mouse } = station.exhibit.look.options;
    const color = clone ? GREY : BEIGE;
    const darkColor = clone ? GREY_DARK : BEIGE_DARK;
    addRoundedBox(model, [5.3, 1.5, 4.1], 0.08, material(color), 0, 0.8, -0.6);
    addBox(model, [5.1, 0.1, 3.9], material(BLACK), 0, 0.05, -0.6);
    addBox(model, [3.5, 1.15, 0.05], material(darkColor), 0.75, 0.82, 1.45);
    addFloppyDrive525(model, -0.1, 0.83, 1.5, { fullHeight: true });
    if (hardDisk) {
        addBox(model, [1.55, 1.05, 0.08], material(BLACK), 1.6, 0.83, 1.5);
        addBox(model, [1.2, 0.3, 0.03], material('#343945'), 1.6, 0.98, 1.55);
        addLed(model, station, 1.05, 0.45, 1.56, LED_RED);
    } else {
        addFloppyDrive525(model, 1.6, 0.83, 1.5, { fullHeight: true });
    }
    addVents(model, 1.2, -1.8, 1.15, 1.46, 7);
    addBox(model, [0.1, 0.35, 0.2], material(RED), 2.7, 0.75, -1.4);

    addMonitor(model, station, 0, 1.55, 0.75, { color, darkColor, knobs: true });
    addKeyboard(model, -0.1, 3.1, {
        color,
        width: 4.5,
        ...(clone && { keyColor: '#ffffff', darkKeyColor: '#a9b0b4' }),
    });
    addDiskStack(model, -3.6, 2.6, { size: 1.05 });
    if (mouse) addMouse(model, 3.3, 3, GREY, GREY_DARK);
    else addMug(model, 3.4, 2.4, hardDisk ? '#12a35a' : RED);
}

function buildLuggable(model, station) {
    addRoundedBox(model, [5.6, 2.9, 3.6], 0.16, material(GREY), 0, 1.5, -0.4);
    addRoundedBox(model, [5.3, 2.6, 0.2], 0.1, material(BLACK), 0, 1.5, 1.45);
    const bezelHole = { width: 2.2, height: 1.65, y: 0.08 };
    addRoundedBox(model, [2.75, 2.25, 0.25], 0.1, material('#3a3f4a'), -1.15, 1.5, 1.52, bezelHole);
    addScreen(model, station, 2.3, 1.74, -1.15, 1.58, 1.53, 0.06);
    addFloppyDrive525(model, 1.45, 1.95, 1.6);
    addFloppyDrive525(model, 1.45, 1.3, 1.6);
    addDisc(model, 0.1, 0.12, material('#ddd'), 0.6, 0.55, 1.6);
    addDisc(model, 0.1, 0.12, material('#ddd'), 0.95, 0.55, 1.6);
    addLed(model, station, 2.2, 0.55, 1.58, LED_RED);

    addBox(model, [2, 0.16, 0.3], material(BLACK), 0, 3.22, -0.4);
    addBox(model, [0.2, 0.35, 0.3], material(BLACK), -1, 3.05, -0.4);
    addBox(model, [0.2, 0.35, 0.3], material(BLACK), 1, 3.05, -0.4);

    addKeyboard(model, 0, 3, { color: GREY, width: 5.2, keyColor: '#f4f1e4', darkKeyColor: '#8d94a0' });
    addDiskStack(model, -3.7, 2.2, { size: 1.05, count: 4 });
    addMug(model, 3.7, 2, BLUE);
}

function buildSlim(model, station) {
    const color = '#e9e5d6';
    addRoundedBox(model, [4.6, 1.15, 4], 0.08, material(color), 0, 0.62, -0.5);
    addBox(model, [4.35, 0.1, 0.05], material('#8b8a80'), 0, 1.02, 1.5);
    addVents(model, 2, -1.05, 0.85, 1.51, 6, '#8b8a80');
    addFloppyDrive35(model, 1.4, 0.68, 1.52, '#d2cebd');
    addBox(model, [0.3, 0.3, 0.1], material(RED), 1.95, 0.32, 1.52);
    addBox(model, [0.5, 0.14, 0.04], material(BLUE), -1.8, 0.27, 1.52);

    addMonitor(model, station, 0, 1.2, 0.7, { color, darkColor: '#bdb8a6' });
    addKeyboard(model, -0.2, 3.1, { color, functionKeys: true, keyColor: '#fff', darkKeyColor: '#c4c2b6' });
    addMouse(model, 3.2, 3, color, '#8b8a80');
    addDiskStack(model, -3.4, 2.6, { size: 0.8 });
}

function buildDesktop386(model, station) {
    addRoundedBox(model, [5.4, 1.7, 4.1], 0.1, material(BEIGE), 0, 0.9, -0.6);
    addBox(model, [5.1, 0.1, 0.05], material(BEIGE_DARK), 0, 1.45, 1.46);
    addFloppyDrive525(model, 1.6, 1.05, 1.48);
    addFloppyDrive35(model, 1.6, 0.48, 1.48, BEIGE);
    addBox(model, [0.75, 0.36, 0.05], material('#1a0505'), -0.4, 0.98, 1.47);
    addLedDisplay(model, '25', -0.4, 0.98, 1.51);
    addBox(model, [0.22, 0.2, 0.1], material(RED), -1.1, 0.95, 1.48);
    addBox(model, [0.22, 0.2, 0.1], material('#fff'), -1.5, 0.95, 1.48);
    addDisc(model, 0.1, 0.06, material('#bbb'), -2.1, 0.95, 1.48);
    addLed(model, station, -1.1, 0.6, 1.47);
    addLed(model, station, -1.4, 0.6, 1.47, LED_AMBER);
    addVents(model, 1.3, -1.7, 0.42, 1.46, 3);

    addMonitor(model, station, 0, 1.75, 0.75);
    addKeyboard(model, -0.2, 3.1, { functionKeys: true });
    addMouse(model, 3.2, 3);
    addDiskStack(model, -3.6, 2.6, { size: 0.8, count: 8 });
}

function addOpenCaseInterior(model, x, height) {
    addBox(model, [0.04, height - 0.5, 3.3], material('#12633f'), x - 1, height / 2 + 0.08, -0.6);
    ['#0e8a55', '#0e8a55', '#1b4fc0', '#0e8a55'].forEach((color, i) => {
        addBox(model, [0.12, 0.5, 1.6], material(color), x - 1.05, 0.7 + i * 0.62, -1);
    });
    addBox(model, [0.1, 0.7, 0.7], material('#c9c9c9'), x - 1.05, 2.7, 0.5);
}

// Fills the front of the tower from top to bottom, one bay at a time.
function addTowerFront(model, station, x, z, color) {
    const { height, cdDrives = 0, emptyBays = 0, floppy525, mhz, rounded } = station.exhibit.look.options;
    let y = height - 0.35;
    for (let i = 0; i < cdDrives; i++) {
        addCdDrive(model, x, y, z);
        y -= 0.52;
    }
    for (let i = 0; i < emptyBays; i++) {
        addBox(model, [1.55, 0.44, 0.04], material(BEIGE_DARK), x, y, z);
        y -= 0.52;
    }
    if (floppy525) {
        addFloppyDrive525(model, x, y, z);
        y -= 0.52;
    }
    addFloppyDrive35(model, x, y, z + 0.01, color);
    y -= 0.5;
    if (mhz) {
        addBox(model, [0.7, 0.36, 0.05], material('#1a0505'), x - 0.35, y, z);
        addLedDisplay(model, mhz, x - 0.35, y, z + 0.04);
        addBox(model, [0.22, 0.18, 0.1], material('#fff'), x + 0.45, y, z);
        y -= 0.42;
    }
    addDisc(model, 0.16, 0.1, material(rounded ? BLUE : RED), x + 0.5, y, z + 0.03);
    addLed(model, station, x - 0.5, y + 0.06, z + 0.02);
    addLed(model, station, x - 0.5, y - 0.1, z + 0.02, LED_AMBER);
    y -= 0.32;
    if (y > 0.5) addVents(model, 1.3, x, y, z, Math.min(9, Math.floor((y - 0.25) / 0.1)));
}

function buildTower(model, station) {
    const { height, rounded, bigMonitor, openCase, speakers, floppyStack, mug, cdDrives } = station.exhibit.look.options;
    const color = rounded ? '#ded3b4' : BEIGE;
    const x = 2.95;
    addRoundedBox(model, [1.95, height, 3.9], rounded ? 0.3 : 0.08, material(color), x, height / 2 + 0.08, -0.55);
    addBox(model, [2.1, 0.1, 3.6], material(BEIGE_DARK), x, 0.05, -0.5);
    addTowerFront(model, station, x, 1.42, color);
    if (openCase) addOpenCaseInterior(model, x, height);

    addMonitor(model, station, -0.55, 0, 0.55, {
        scale: bigMonitor ? 1.16 : 1,
        color,
        darkColor: rounded ? '#b5a681' : BEIGE_DARK,
    });
    addKeyboard(model, -0.6, 3, { color, functionKeys: true });
    addMouse(model, 2.6, 3, color);
    if (speakers) addSpeaker(model, -3.15, 0.4, color);
    if (floppyStack) addDiskStack(model, -3.6, 2.6, { size: 0.8, count: 14 });
    if (mug) addMug(model, -3.3, 2.3, mug);
    if (cdDrives) addCdStack(model, -3.5, 2.5);
}

function buildCorporate(model, station) {
    addRoundedBox(model, [5, 1.25, 4.1], 0.14, material(BLACK), 0, 0.68, -0.5);
    addBox(model, [4.8, 0.06, 0.05], material('#5a6170'), 0, 0.98, 1.55);
    addCdDrive(model, -1.2, 0.66, 1.55, '#31353f');
    addFloppyDrive35(model, 0.6, 0.66, 1.55, '#31353f');
    addDisc(model, 0.17, 0.08, material('#8d95a5'), 1.95, 0.66, 1.55);
    addLed(model, station, 1.55, 0.66, 1.56);

    addMonitor(model, station, 0, 1.3, 0.7, { scale: 1.08, color: BLACK, darkColor: '#17191f' });
    addKeyboard(model, -0.2, 3.1, { color: BLACK, functionKeys: true, keyColor: '#3b404c', darkKeyColor: '#2a2e38' });
    addMouse(model, 3.2, 3, BLACK, '#5a6170');
    addMug(model, -3.3, 2.4, '#fff');
}

function drawSunLogo(ctx, width, height) {
    ctx.fillStyle = ctx.strokeStyle = '#4b3f8f';
    ctx.font = `600 ${height * 0.72}px Georgia,'Times New Roman',serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('Sun', height * 1.12, height * 0.54, width - height * 1.12);

    // Four U shapes around a center, each a quarter turn from the last, standing on one corner.
    ctx.translate(height / 2, height / 2);
    ctx.rotate(Math.PI / 4);
    const cell = height * 0.35;
    ctx.lineWidth = cell * 0.18;
    for (let quarter = 0; quarter < 4; quarter++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(cell * 0.16, cell * 0.08);
        ctx.lineTo(cell * 0.16, cell * 0.9);
        ctx.lineTo(cell * 0.9, cell * 0.9);
        ctx.lineTo(cell * 0.9, cell * 0.08);
        ctx.moveTo(cell * 0.53, cell * 0.08);
        ctx.lineTo(cell * 0.53, cell * 0.62);
        ctx.stroke();
    }
}

function drawUltraBadge(ctx, width, height) {
    ctx.fillStyle = '#2b2a33';
    ctx.font = `italic 800 ${height * 0.7}px Archivo,Arial,sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('ULTRA', 0, height * 0.52, width - height * 1.1);
    ctx.fillStyle = '#d8322a';
    ctx.beginPath();
    ctx.arc(width - height / 2, height / 2, height * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `800 ${height * 0.7}px Archivo,Arial,sans-serif`;
    ctx.fillText('1', width - height / 2, height * 0.54);
}

// Five triangular vents, alternately pointing down and up.
function drawUltraGrille(ctx, width, height) {
    const base = height * 1.5;
    const spacing = width * 0.17;
    for (let i = 0; i < 5; i++) {
        const x = width / 2 + (i - 2) * spacing;
        const tip = i % 2 ? height * 0.12 : height * 0.88;
        const flat = height - tip;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - base / 2, flat);
        ctx.lineTo(x + base / 2, flat);
        ctx.lineTo(x, tip);
        ctx.closePath();
        ctx.fillStyle = '#85858c';
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = '#24242a';
        for (let row = 0; row * 9 < height; row++) {
            for (let column = -9; column <= 9; column++) {
                ctx.fillRect(x + column * 9 + (row % 2 ? 4.5 : 0) - 2.5, row * 9, 5, 5);
            }
        }
        ctx.restore();
    }
}

// Sun Ultra 1, a desktop from Solaris 2.6's day, with a Type 5 keyboard and three-button mouse.
function buildUltra1(model, station) {
    const color = '#ddd5bd';
    const darkColor = '#b3ab94';
    addRoundedBox(model, [5.2, 1.25, 4.3], 0.06, material(color), 0, 0.68, -0.5);
    addBox(model, [3.6, 0.6, 0.08], material('#a3a3a8'), 0, 0.38, 1.66);
    addDecal(model, [3.6, 0.6], drawUltraGrille, 0, 0.38, 1.71);
    addDecal(model, [0.95, 0.34], drawSunLogo, -1.95, 1.0, 1.66);
    addDecal(model, [0.85, 0.24], drawUltraBadge, 2.0, 1.0, 1.66);
    addLed(model, station, 1.35, 1.0, 1.65);
    // The CD-ROM and floppy drives open on the right side of the case.
    addBox(model, [0.05, 0.42, 1.5], material(GREY), 2.6, 0.95, 0.6);
    addBox(model, [0.05, 0.05, 1.3], material(GREY_DARK), 2.63, 0.95, 0.6);
    addBox(model, [0.05, 0.3, 1.1], material(GREY), 2.6, 0.45, 0.6);
    addBox(model, [0.05, 0.05, 0.9], material(BLACK), 2.63, 0.47, 0.6);

    addMonitor(model, station, 0, 1.3, 0.6, { scale: 1.16, color, darkColor });
    station.monitorLogo = addDecal(model, [0.6, 0.21], drawSunLogo, -1.4, 2.2, 0.96);
    addKeyboard(model, -0.35, 3.1, {
        color, width: 4.8, functionKeys: true, leftKeys: true, keyColor: '#f1ecdc', darkKeyColor: '#c3bca8',
    });
    addSunMouse(model, 3.2, 3.1, color, darkColor);
}

function buildRack(model, station) {
    const x = 2.75;
    const frame = material(BLACK_DARK);
    for (const side of [-1.35, 1.35]) {
        for (const z of [1.2, -2.2]) addBox(model, [0.14, 5.6, 0.14], frame, x + side, 2.8, z);
    }
    addBox(model, [2.9, 0.14, 3.6], frame, x, 5.6, -0.5);
    addBox(model, [2.9, 0.14, 3.6], frame, x, 0.12, -0.5);

    const addUnit = (y, height, color) => addBox(model, [2.6, height, 3.2], material(color), x, y + 0.05, -0.45);
    [0.5, 1.15, 1.8].forEach((y, i) => {
        addUnit(y, 0.55, i % 2 ? '#c8ccd6' : '#e6e8ee');
        addVents(model, 1.2, x - 0.4, y + 0.2, 1.17, 4, '#5a6170');
        addLed(model, station, x + 0.6, y + 0.1, 1.17);
        addLed(model, station, x + 0.8, y + 0.1, 1.17, '#39a8ff');
    });
    [2.65, 3.7].forEach((y, i) => {
        addUnit(y, 0.95, i % 2 ? '#e6e8ee' : '#c8ccd6');
        for (let bay = 0; bay < 6; bay++) {
            addBox(model, [0.36, 0.8, 0.06], material('#3b404c'), x - 1.02 + bay * 0.41, y + 0.05, 1.17);
            addLed(model, station, x - 1.02 + bay * 0.41, y - 0.25, 1.21);
        }
    });
    for (const y of [4.5, 5]) {
        addUnit(y, 0.4, RED);
        for (let port = 0; port < 8; port++) {
            addLed(model, station, x - 0.9 + port * 0.25, y + 0.05, 1.17, port % 3 ? undefined : LED_AMBER);
        }
    }

    addMonitor(model, station, -1.1, 0, 0.55, { color: GREY, darkColor: GREY_DARK });
    addKeyboard(model, -1.1, 3, { color: GREY, functionKeys: true, keyColor: '#fff', darkKeyColor: '#b4b8c0' });
    addMug(model, -3.7, 2.4, '#12a35a');
}

function buildHome(model, station) {
    const silver = '#d5dbe6';
    const x = 2.95;
    addRoundedBox(model, [1.95, 4.4, 3.8], 0.4, material(silver, 0.35), x, 2.25, -0.55);
    addRoundedBox(model, [1.6, 3.5, 0.2], 0.3, material(BLUE, 0.25), x, 2.5, 1.42);
    addCdDrive(model, x, 3.7, 1.53, silver);
    addCdDrive(model, x, 3.15, 1.53, silver);
    addFloppyDrive35(model, x, 2.6, 1.54, silver);
    addDisc(model, 0.3, 0.12, material(silver, 0.3), x, 1.75, 1.55);
    addDisc(model, 0.17, 0.14, material('#8fd0ff'), x, 1.75, 1.57);
    addLed(model, station, x, 1.25, 1.55, '#7fe0ff');
    addVents(model, 1, x, 0.45, 1.38, 3, '#7e8798');

    addMonitor(model, station, -0.55, 0, 0.55, { scale: 1.1, color: silver, darkColor: BLUE });
    addSpeaker(model, -3.3, 0.4, silver, 1.9);
    addSpeaker(model, 1.5, 2, silver, 1.1);
    addKeyboard(model, -0.7, 3.05, { color: silver, functionKeys: true, keyColor: '#fff', darkKeyColor: '#79a5ff' });
    addMouse(model, 3, 3.1, silver, BLUE);
    addCdStack(model, -3.6, 2.5);
}

const BUILDERS = {
    xt: buildXt,
    luggable: buildLuggable,
    slim: buildSlim,
    desktop386: buildDesktop386,
    tower: buildTower,
    corporate: buildCorporate,
    ultra1: buildUltra1,
    rack: buildRack,
    home: buildHome,
};

export function buildComputer(station) {
    BUILDERS[station.exhibit.look.build](station.model, station);
}
