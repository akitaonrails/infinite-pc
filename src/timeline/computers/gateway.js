import { addBox, addDecal, addDisc, addRoundedBox, material } from '../primitives.js';
import {
    addCdDrive, addDiskStack, addFloppyDrive35, addFloppyDrive525, addKeyboard, addLed, addMonitor, addMouse, addSpeaker,
} from '../parts.js';
import { addBadge, gatewayLogo, slots } from '../badges.js';

const SHELL = '#e7e1d1';
const SHELL_DARK = '#bab39f';
const logo = { size: [0.86, 0.13], draw: gatewayLogo };
const keys = { keyColor: '#f6f3e8', darkKeyColor: '#bdb7a5' };

// The black and white cowhide of Gateway's shipping boxes.
function drawCowhide(ctx, width, height) {
    ctx.fillStyle = '#f7f4ea';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#17171a';
    for (const [x, y, radius, stretch, tilt] of [
        [0.16, 0.2, 0.17, 1.5, 0.4], [0.7, 0.13, 0.15, 1.7, -0.3], [0.5, 0.52, 0.17, 1.35, 0.9],
        [0.93, 0.55, 0.16, 1.4, 0.2], [0.1, 0.72, 0.13, 1.5, -0.7], [0.68, 0.9, 0.17, 1.6, 0.3], [0.3, 0.98, 0.1, 1.4, 0],
    ]) {
        ctx.beginPath();
        ctx.ellipse(x * width, y * height, radius * width * stretch, radius * height, tilt, 0, Math.PI * 2);
        ctx.ellipse((x + 0.09) * width, (y + 0.05) * height, radius * width * 0.8, radius * height, tilt + 1, 0, Math.PI * 2);
        ctx.fill();
    }
}

function addCowBox(model, x, z, size) {
    addBox(model, [size, size * 0.84, size], material('#f7f4ea'), x, size * 0.42, z);
    addDecal(model, [size, size * 0.84], drawCowhide, x, size * 0.42, z + size / 2 + 0.005);
    const side = addDecal(model, [size, size * 0.84], drawCowhide, x + size / 2 + 0.005, size * 0.42, z);
    side.rotation.y = Math.PI / 2;
    const top = addDecal(model, [size, size], drawCowhide, x, size * 0.84 + 0.005, z);
    top.rotation.x = -Math.PI / 2;
    addBox(model, [0.18, 0.012, size], material('#c9a26a'), x, size * 0.84 + 0.012, z);
}

function addGatewayDesk(model, station, x, monitorY) {
    addMonitor(model, station, x, monitorY, 0.62, { color: SHELL, darkColor: SHELL_DARK, logo });
    addKeyboard(model, x - 0.1, 3.05, { color: SHELL, width: 4.6, functionKeys: true, leftKeys: true, ...keys });
}

// Gateway 2000 desktop, early 1990s: round buttons on the left and drives on the right.
export function buildGatewayDesktop(model, station) {
    const front = 1.52;
    addRoundedBox(model, [5.4, 1.6, 4.2], 0.12, material(SHELL), 0, 0.92, -0.6);
    addBox(model, [5.2, 0.12, 4], material('#7d7869'), 0, 0.06, -0.6);
    addBox(model, [5.3, 0.03, 0.03], material(SHELL_DARK), 0, 1.36, front - 0.01);
    addBadge(model, gatewayLogo, [1.35, 0.2], -1.75, 1.54, front - 0.02);
    for (const x of [-2.2, -1.75]) addDisc(model, 0.13, 0.08, material('#f6f3e8'), x, 1.02, front);
    addLed(model, station, -1.32, 1.08, front);
    addLed(model, station, -1.32, 0.94, front, '#ffb800');
    addBadge(model, slots(18, { color: '#9b9584' }), [2, 0.42], -1.5, 0.48, front);
    addBox(model, [2.9, 1.12, 0.04], material(SHELL_DARK), 1.05, 0.74, front - 0.01);
    addFloppyDrive525(model, 1.6, 1.02, front + 0.01);
    addFloppyDrive35(model, 0.2, 1.02, front + 0.01, SHELL);
    addBox(model, [2.78, 0.42, 0.05], material(SHELL), 1.05, 0.46, front + 0.01);

    addGatewayDesk(model, station, 0, 1.72);
    addMouse(model, 3.3, 3, SHELL, SHELL_DARK);
    addCowBox(model, -3.85, 1.2, 1.5);
}

// Gateway 2000 towers, 1995 to 1998: the name across the top and a fluted lower half.
export function buildGatewayTower(model, station) {
    const { height, speakers } = station.exhibit.look.options;
    const x = 3;
    const front = 1.42;
    addRoundedBox(model, [2, height, 3.9], 0.16, material(SHELL), x, height / 2 + 0.1, -0.55);
    addBox(model, [2.15, 0.12, 4], material(SHELL_DARK), x, 0.06, -0.5);
    addBadge(model, gatewayLogo, [1.3, 0.2], x - 0.1, height - 0.14, front);
    let y = height - 0.58;
    for (let i = 0; i < 2; i++) {
        addBox(model, [1.66, 0.47, 0.04], material(SHELL_DARK), x, y, front);
        if (i) addBox(model, [1.58, 0.42, 0.06], material(SHELL), x, y, front + 0.01);
        else addCdDrive(model, x, y, front + 0.02, SHELL);
        y -= 0.52;
    }
    addBox(model, [1.66, 0.47, 0.04], material(SHELL_DARK), x, y, front);
    addFloppyDrive35(model, x, y, front + 0.03, SHELL);
    y -= 0.5;
    addRoundedBox(model, [1.8, 0.4, 0.14], 0.12, material(SHELL), x, y, front);
    addDisc(model, 0.12, 0.08, material('#4a463c'), x - 0.6, y, front + 0.08);
    addDisc(model, 0.09, 0.08, material('#f6f3e8'), x - 0.25, y, front + 0.08);
    addLed(model, station, x + 0.35, y, front + 0.08);
    addLed(model, station, x + 0.6, y, front + 0.08, '#ffb800');
    const ribHeight = y - 0.55;
    for (let i = 0; i < 10; i++) {
        addBox(model, [0.09, ribHeight, 0.1], material('#f0ebdd'), x - 0.77 + i * 0.171, ribHeight / 2 + 0.28, front);
    }

    addGatewayDesk(model, station, -0.6, 0);
    addMouse(model, 2.75, 3.1, SHELL, SHELL_DARK);
    if (speakers) {
        addSpeaker(model, -3.2, 0.4, SHELL);
        addDiskStack(model, -3.6, 2.6, { size: 0.8, count: 7 });
    } else {
        addCowBox(model, -3.55, 1.1, 1.5);
    }
}
