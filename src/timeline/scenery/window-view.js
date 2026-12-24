import { fillCircle, fillPolygon, fillRect, pixelArtTexture, seededRandom, strokeLine } from '../textures.js';

const PALETTES = {
    day: { skyTop: '#3f7fb8', skyBottom: '#c4dbe0', far: '#7f9db0', near: '#4a6478' },
    sunset: { skyTop: '#3d3566', skyBottom: '#e89a5a', far: '#8a566a', near: '#46304c' },
    night: { skyTop: '#080d22', skyBottom: '#2b3a66', far: '#1a2440', near: '#0e1428' },
    rain: { skyTop: '#5d6f7c', skyBottom: '#a9b4b8', far: '#75858e', near: '#48565f' },
};
const CLOUDS = {
    day: ['#a9c0cc', '#f2f3ec'],
    sunset: ['#a8647a', '#eeb08a'],
    rain: ['#5f6d76', '#7d8b93'],
};
const TREES = {
    day: ['#28502f', '#3d7040', '#639150'],
    sunset: ['#28502f', '#3d7040', '#639150'],
    night: ['#0b1f1c', '#14332b', '#1d4336'],
    rain: ['#28443a', '#365a48', '#47705a'],
};

const layerTexture = (draw, options) => pixelArtTexture([170, 213], [640, 800], draw, { step: 20, ...options });

function drawSky(ctx, width, height, { outside, palette, random }) {
    const sky = ctx.createLinearGradient(0, 150, 0, 640);
    sky.addColorStop(0, palette.skyTop);
    sky.addColorStop(1, palette.skyBottom);
    fillRect(ctx, sky, 0, 0, width, height);
    if (outside === 'night') {
        for (let i = 0; i < 90; i++) {
            fillRect(ctx, random() < 0.3 ? '#fff' : '#8fa0c8', random() * width, random() * 520, 4, 4);
        }
        fillCircle(ctx, '#e8dfc0', 330, 310, 40);
        fillCircle(ctx, '#c9bd98', 342, 318, 12);
        fillCircle(ctx, '#c9bd98', 318, 296, 8);
    }
    if (outside === 'sunset') {
        fillCircle(ctx, '#f0b56a', 330, 450, 92);
        fillCircle(ctx, '#ffe0a0', 330, 450, 62);
    }
}

function drawClouds(ctx, { outside, random }) {
    const [shade, light] = CLOUDS[outside];
    for (let i = 0; i < 4; i++) {
        const x = 90 + i * 150;
        const y = 250 + random() * 150;
        const puffs = 4 + Math.floor(random() * 3);
        for (const [color, offsetY] of [
            [shade, 10],
            [light, 0],
        ]) {
            for (let j = 0; j < puffs; j++) {
                fillCircle(ctx, color, x + j * 24 - 40, y + offsetY - (j % 2) * 13, 16 + (j % 3) * 7);
            }
        }
    }
}

function drawWindTurbines(ctx) {
    ctx.strokeStyle = '#d8d4cc';
    ctx.lineWidth = 8;
    for (const x of [120, 330, 540]) {
        strokeLine(ctx, [x, 640], [x, 290]);
        for (let blade = 0; blade < 3; blade++) {
            const angle = blade * 2.094 + x;
            strokeLine(ctx, [x, 290], [x + Math.cos(angle) * 88, 290 + Math.sin(angle) * 88]);
        }
    }
}

// Rooftops follow the decade: TV antennas, satellite dishes, cell towers, solar panels.
function drawRooftop(ctx, { year, isLit, random }, x, top, width) {
    const center = x + width * 0.5;
    const color = isLit ? '#1a1626' : '#33424e';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;
    if (year < 1990) {
        strokeLine(ctx, [center, top], [center, top - 50]);
        for (let i = 0; i < 3; i++) {
            const y = top - 46 + i * 13;
            strokeLine(ctx, [center - 20 + i * 4, y], [center + 20 - i * 4, y]);
        }
    } else if (year < 2000) {
        ctx.beginPath();
        ctx.arc(center, top - 20, 18, 0.4, 3.5);
        ctx.fill();
        ctx.fillRect(center - 2, top - 18, 5, 18);
    } else if (year < 2010) {
        if (random() >= 0.65) return;
        strokeLine(ctx, [center - 12, top], [center, top - 88], [center + 12, top]);
        strokeLine(ctx, [center - 8, top - 30], [center + 8, top - 30]);
        fillCircle(ctx, '#e0382c', center, top - 90, 7);
    } else {
        fillPolygon(ctx, '#2f66a8', [x + 6, top], [x + 22, top - 22], [x + width - 6, top - 22], [x + width - 20, top]);
        fillRect(ctx, '#8fbce0', x + 22, top - 22, width - 28, 4);
    }
}

function drawBuilding(ctx, { palette, isLit, random }, isNear, x, top, width) {
    fillRect(ctx, isNear ? palette.near : palette.far, x, top, width, 800);
    fillRect(ctx, 'rgba(0,0,0,.28)', x + width * 0.68, top, width * 0.32, 800);
    fillRect(ctx, 'rgba(255,235,205,.2)', x, top, 4, 800);
    fillRect(ctx, 'rgba(255,235,205,.2)', x, top, width, 5);
    if (random() < 0.5) {
        for (let y = top + 8; y < 700; y += 11) fillRect(ctx, 'rgba(0,0,0,.16)', x, y, width, 4);
    }
    for (let y = top + 16; y < 660; y += 23) {
        for (let windowX = x + 9; windowX < x + width - 12; windowX += 19) {
            const chance = random();
            let color = 'rgba(8,14,30,.38)';
            if (isLit && chance < 0.4) color = chance < 0.12 ? '#fff0b8' : '#e0a850';
            fillRect(ctx, color, windowX, y, 8, 12);
        }
    }
}

function drawCity(ctx, canvasWidth, scene, isNear) {
    const { year, random } = scene;
    const density = Math.min(1, (year - 1978) / 24);
    if (!isNear && year > 2010) drawWindTurbines(ctx);
    let x = 0;
    while (x < canvasWidth - 34) {
        const width = Math.min(canvasWidth - x, 52 + random() * 60);
        const height = isNear ? 90 + random() * 110 : 140 + random() * (100 + 190 * density);
        const top = (isNear ? 664 : 616) - height;
        drawBuilding(ctx, scene, isNear, x, top, width);
        if (isNear) drawRooftop(ctx, scene, x, top, width);
        x += width + (isNear ? 6 + random() * 24 : 0);
    }
}

function drawStreet(ctx, width, { outside, random }) {
    const isNight = outside === 'night';
    const [dark, medium, light] = TREES[outside];
    for (let i = 0; i < 8; i++) {
        const x = 40 + i * 80;
        const radius = 34 + random() * 16;
        fillRect(ctx, '#2c1c14', x - 4, 660, 9, 40);
        fillCircle(ctx, dark, x, 664, radius);
        fillCircle(ctx, medium, x - 5, 656, radius * 0.78);
        for (let j = 0; j < 9; j++) fillCircle(ctx, light, x - 22 + random() * 32, 636 + random() * 30, 4);
    }
    fillRect(ctx, isNight ? '#2a2d38' : '#8a8478', 0, 694, width, 12);
    fillRect(ctx, isNight ? '#14161f' : '#45454a', 0, 706, width, 94);
    for (let i = 0; i < 140; i++) {
        const color = random() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.22)';
        fillRect(ctx, color, random() * width, 708 + random() * 90, 4, 4);
    }
    for (let i = 0; i < 8; i++) fillRect(ctx, isNight ? '#8a8060' : '#cfc6a0', i * 80, 744, 40, 5);
}

function drawCar(ctx, { year, isLit }, { body, trim, ground, facingRight }) {
    const x = 200;
    ctx.fillStyle = body;
    if (year >= 1995) {
        ctx.beginPath();
        ctx.ellipse(x + 70, ground - 22, 50, 30, 0, Math.PI, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x, ground - 28, 146, 28, 12);
        ctx.fill();
    } else {
        ctx.fillRect(x, ground - 27, 148, 27);
        fillPolygon(ctx, body, [x + 32, ground - 26], [x + 46, ground - 52], [x + 108, ground - 52], [x + 122, ground - 26]);
    }
    fillRect(ctx, trim, x + 4, ground - 10, 140, 10);
    for (const windowX of [x + 48, x + 78]) fillRect(ctx, isLit ? '#33405a' : '#a9c6d0', windowX, ground - 46, 24, 17);
    for (const wheelX of [x + 32, x + 114]) {
        fillCircle(ctx, '#141416', wheelX, ground, 14);
        fillCircle(ctx, '#9a9a98', wheelX, ground, 6);
    }
    const [headlightX, taillightX] = facingRight ? [x + 140, x] : [x, x + 140];
    fillRect(ctx, '#ffe9a0', headlightX, ground - 22, 7, 8);
    fillRect(ctx, '#d8281c', taillightX, ground - 22, 7, 8);
}

function secondCarColors(year) {
    if (year < 1990) return { body: '#c9a13a', trim: '#8a6a20' };
    if (year < 2010) return { body: '#4a6fa0', trim: '#2f4a72' };
    return { body: '#d8d8d2', trim: '#9a9a96' };
}

function drawRain(ctx, width, height, { random }) {
    for (let i = 0; i < 110; i++) {
        fillRect(ctx, '#c8d6dc', random() * width, random() * height, 4, 20 + random() * 16);
    }
}

// The view outside the window, back to front. `distance` is how far behind the glass a layer
// sits, which sets its parallax; `velocityX`/`velocityY` move it on its own.
export function createWindowLayers({ id, year, look: { outside } }) {
    const seed = year * 31 + id.length;
    const isLit = outside === 'night' || outside === 'sunset';
    const sceneWithSeed = offset => ({
        year,
        outside,
        isLit,
        palette: PALETTES[outside],
        random: seededRandom(seed + offset),
    });
    const layers = [];
    const addLayer = (distance, draw, { velocityX = 0, velocityY = 0, ...options } = {}) => {
        layers.push({ distance, velocityX, velocityY, texture: layerTexture(draw, options) });
    };

    addLayer(10000, (ctx, width, height) => drawSky(ctx, width, height, sceneWithSeed(0)));
    if (outside !== 'night') addLayer(260, ctx => drawClouds(ctx, sceneWithSeed(3)), { velocityX: 0.0011 });
    addLayer(70, (ctx, width) => drawCity(ctx, width, sceneWithSeed(7), false));
    addLayer(26, (ctx, width) => drawCity(ctx, width, sceneWithSeed(11), true));
    addLayer(10, (ctx, width) => drawStreet(ctx, width, sceneWithSeed(19)));
    addLayer(
        9,
        ctx => drawCar(ctx, sceneWithSeed(0), { body: '#b8433a', trim: '#7c2822', ground: 733, facingRight: true }),
        { velocityX: -0.011 },
    );
    addLayer(7.5, ctx => drawCar(ctx, sceneWithSeed(0), { ...secondCarColors(year), ground: 764, facingRight: false }), {
        velocityX: 0.008,
    });
    if (outside === 'rain') {
        addLayer(4, (ctx, width, height) => drawRain(ctx, width, height, sceneWithSeed(0)), {
            velocityX: 0.004,
            velocityY: 0.085,
            alphaCutoff: 60,
        });
    }
    return layers;
}
