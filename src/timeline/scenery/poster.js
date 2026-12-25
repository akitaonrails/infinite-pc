import { fillCircle, fillPolygon, fillRect, pixelArtTexture, seededRandom, strokeLine } from '../textures.js';

function drawRocket({ ctx, width, background, primary, secondary, random }) {
    for (let i = 0; i < 60; i++) fillCircle(ctx, '#fff', random() * width, random() * 430, random() * 2 + 0.6);
    fillCircle(ctx, secondary, 350, 140, 64);
    fillCircle(ctx, background, 325, 125, 56);
    ctx.save();
    ctx.translate(225, 270);
    ctx.rotate(0.35);
    fillPolygon(ctx, secondary, [-26, 120], [0, 215], [26, 120]);
    fillPolygon(ctx, primary, [-80, 130], [-36, 30], [-36, 120]);
    fillPolygon(ctx, primary, [80, 130], [36, 30], [36, 120]);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -160);
    ctx.quadraticCurveTo(64, -60, 40, 120);
    ctx.lineTo(-40, 120);
    ctx.quadraticCurveTo(-64, -60, 0, -160);
    ctx.fill();
    fillCircle(ctx, primary, 0, -20, 24);
    fillCircle(ctx, background, 0, -20, 15);
    ctx.restore();
}

function drawSunset({ ctx, width, height, background, primary, secondary }) {
    fillCircle(ctx, primary, width / 2, 240, 130);
    for (let i = 0; i < 5; i++) fillRect(ctx, background, 0, 250 + i * 24, width, 4 + i * 3);
    fillPolygon(ctx, secondary, [0, 460], [0, 360], [120, 250], [210, 350], [300, 280], [width, 400], [width, 460]);
    fillRect(ctx, secondary, 0, 455, width, height);
}

function drawTape({ ctx, primary, secondary }) {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(50, 120, 380, 250, 22);
    ctx.fill();
    fillRect(ctx, '#fff', 82, 150, 316, 120);
    fillRect(ctx, secondary, 82, 176, 316, 14);
    fillRect(ctx, secondary, 82, 200, 316, 14);
    ctx.fillStyle = '#151515';
    ctx.beginPath();
    ctx.roundRect(130, 222, 220, 76, 38);
    ctx.fill();
    for (const x of [172, 308]) {
        fillCircle(ctx, '#fff', x, 260, 24);
        fillCircle(ctx, secondary, x, 260, 10);
    }
    fillPolygon(ctx, '#151515', [130, 370], [155, 316], [325, 316], [350, 370]);
}

function drawGrid({ ctx, width, primary, secondary }) {
    const center = width / 2;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 3;
    for (let i = 0; i <= 10; i++) {
        strokeLine(ctx, [center + (i - 5) * 26, 240], [center + (i - 5) * 120, 470]);
        const y = 240 + 230 * (i / 10) ** 2;
        strokeLine(ctx, [0, y], [width, y]);
    }
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(120, 80, 240, 200, 16);
    ctx.fill();
    fillRect(ctx, '#fff', 146, 104, 188, 130);
    for (let i = 0; i < 5; i++) fillRect(ctx, secondary, 162 + i * 33, 216 - i * 20, 22, 14 + i * 20);
    fillRect(ctx, secondary, 190, 280, 100, 22);
}

function drawRobot({ ctx, background, primary, secondary }) {
    fillRect(ctx, primary, 130, 250, 220, 190);
    fillRect(ctx, primary, 160, 100, 160, 120);
    fillRect(ctx, secondary, 205, 220, 70, 30);
    fillRect(ctx, secondary, 80, 260, 38, 150);
    fillRect(ctx, secondary, 362, 260, 38, 150);
    fillRect(ctx, secondary, 236, 55, 8, 45);
    fillCircle(ctx, secondary, 240, 50, 14);
    for (const x of [205, 275]) {
        fillCircle(ctx, '#fff', x, 150, 24);
        fillCircle(ctx, secondary, x, 150, 9);
    }
    fillRect(ctx, '#fff', 190, 190, 100, 12);
    fillRect(ctx, '#fff', 165, 285, 150, 80);
    [secondary, primary, background, secondary].forEach((color, i) => fillCircle(ctx, color, 190 + i * 34, 325, 11));
}

function drawShapes({ ctx, primary, secondary, ink }) {
    fillCircle(ctx, primary, 170, 190, 110);
    fillPolygon(ctx, secondary, [220, 430], [430, 430], [325, 200]);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    strokeLine(ctx, ...Array.from({ length: 8 }, (_, i) => [50 + i * 30, i % 2 ? 360 : 400]));
    for (let i = 0; i < 16; i++) fillRect(ctx, ink, 320 + (i % 4) * 26, 70 + Math.floor(i / 4) * 26, 10, 10);
}

function drawGlobe({ ctx, width, background, primary, secondary }) {
    const center = width / 2;
    const radius = 165;
    fillCircle(ctx, primary, center, 250, radius);
    ctx.strokeStyle = background;
    ctx.lineWidth = 5;
    for (const squash of [0.33, 0.7]) {
        ctx.beginPath();
        ctx.ellipse(center, 250, radius * squash, radius, 0, 0, 7);
        ctx.stroke();
    }
    for (const y of [-90, 0, 90]) {
        const halfChord = Math.sqrt(radius ** 2 - y * y);
        strokeLine(ctx, [center - halfChord, 250 + y], [center + halfChord, 250 + y]);
    }
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(center, 250, 225, 62, -0.4, 0, 7);
    ctx.stroke();
    fillCircle(ctx, secondary, 430, 150, 18);
}

function drawDisc({ ctx, width, background, primary, secondary }) {
    const center = width / 2;
    fillCircle(ctx, primary, center, 250, 175);
    for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? secondary : 'rgba(255,255,255,.55)';
        ctx.beginPath();
        ctx.moveTo(center, 250);
        ctx.arc(center, 250, 172, i * 1.05, i * 1.05 + 0.3);
        ctx.fill();
    }
    fillCircle(ctx, '#fff', center, 250, 56);
    fillCircle(ctx, background, center, 250, 24);
}

function drawSign({ ctx, background, primary }) {
    fillPolygon(ctx, primary, [240, 70], [430, 400], [50, 400]);
    fillPolygon(ctx, background, [240, 125], [385, 375], [95, 375]);
    fillRect(ctx, primary, 226, 200, 28, 100);
    fillCircle(ctx, primary, 240, 338, 17);
}

const MOTIFS = {
    rocket: drawRocket,
    sunset: drawSunset,
    tape: drawTape,
    grid: drawGrid,
    robot: drawRobot,
    shapes: drawShapes,
    globe: drawGlobe,
    disc: drawDisc,
    sign: drawSign,
};

function drawWear(ctx, width, height) {
    ctx.strokeStyle = 'rgba(0,0,0,.09)';
    ctx.lineWidth = 2;
    strokeLine(ctx, [0, height / 2], [width, height / 2]);
    strokeLine(ctx, [width / 2, 0], [width / 2, height]);
    const light = ctx.createLinearGradient(0, 0, width, height);
    light.addColorStop(0, 'rgba(255,240,200,.16)');
    light.addColorStop(1, 'rgba(30,10,0,.3)');
    fillRect(ctx, light, 0, 0, width, height);
}

export function createPosterTexture({ id, look }) {
    const { motif, title, subtitle, background } = look.poster;
    const isLight = /^#[def]/.test(background);
    const ink = isLight && motif !== 'sunset' ? '#151515' : '#fff';
    const random = seededRandom(id.length * 97 + 7);

    const draw = (ctx, width, height) => {
        fillRect(ctx, background, 0, 0, width, height);
        MOTIFS[motif]({ ctx, width, height, random, ink, ...look.poster });
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.font = '800 78px Archivo,Arial Black,sans-serif';
        ctx.fillText(title, width / 2, 555, width - 50);
        drawWear(ctx, width, height);
    };
    const overlay = ctx => {
        ctx.fillStyle = ink;
        ctx.font = '16px VT323,monospace';
        ctx.textAlign = 'center';
        ctx.fillText(subtitle, 70, 180, 132);
    };
    return pixelArtTexture([141, 194], [480, 660], draw, { step: 30, overlay });
}
