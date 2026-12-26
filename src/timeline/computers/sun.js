import { BLACK, GREY, GREY_DARK, addBox, addDecal, addRoundedBox, material } from '../primitives.js';
import { addKeyboard, addLed, addMonitor, addSunMouse } from '../parts.js';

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
export function buildUltra1(model, station) {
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

    addMonitor(model, station, 0, 1.3, 0.6, {
        scale: 1.16, color, darkColor, logo: { size: [0.6, 0.21], draw: drawSunLogo },
    });
    addKeyboard(model, -0.35, 3.1, {
        color, width: 4.8, functionKeys: true, leftKeys: true, keyColor: '#f1ecdc', darkKeyColor: '#c3bca8',
    });
    addSunMouse(model, 3.2, 3.1, color, darkColor);
}
