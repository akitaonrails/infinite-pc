import { rooms } from '../looks.js';
import { fillPolygon, fillRect, pixelArtTexture, seededRandom } from '../textures.js';

function drawStripes({ ctx, width, height, trimY, wall }) {
    for (let x = 0; x < width; x += 70) {
        fillRect(ctx, wall.dark, x, 0, 35, height);
        fillRect(ctx, wall.light, x + 42, 0, 3, height);
        fillRect(ctx, wall.light, x + 60, 0, 3, height);
        for (let y = 20; y < trimY; y += 70) {
            fillPolygon(ctx, wall.light, [x + 17, y], [x + 27, y + 14], [x + 17, y + 28], [x + 7, y + 14]);
            fillPolygon(ctx, wall.base, [x + 17, y + 7], [x + 22, y + 14], [x + 17, y + 21], [x + 12, y + 14]);
        }
    }
}

function drawConfetti({ ctx, wall, random }) {
    for (let i = 0; i < 150; i++) {
        ctx.save();
        ctx.translate(((i % 15) + 0.5) * 70 + random() * 30 - 15, Math.floor(i / 15) * 80 + 40 + random() * 30 - 15);
        ctx.rotate(Math.floor(random() * 4) * 0.785);
        const color = [wall.light, wall.dark, '#c9b45a'][i % 3];
        if (i % 2) fillRect(ctx, color, -12, -3, 24, 6);
        else fillPolygon(ctx, color, [-10, 9], [10, 9], [0, -10]);
        ctx.restore();
    }
}

function drawChecks({ ctx, width, height, wall }) {
    for (let x = 0; x < width; x += 60) {
        for (let y = 0; y < height; y += 60) {
            if (((x + y) / 60) % 2) fillRect(ctx, wall.dark, x, y, 60, 60);
            fillRect(ctx, wall.light, x + 27, y + 27, 6, 6);
        }
    }
}

function drawPlasterAndStains({ ctx, width, height, trimY, random }) {
    for (let i = 0; i < 1500; i++) {
        const color = random() < 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,235,205,.12)';
        fillRect(ctx, color, random() * width, random() * height, 3 + random() * 7, 3);
    }
    for (let i = 0; i < 14; i++) {
        const x = random() * width;
        const y = random() * trimY;
        const stain = ctx.createRadialGradient(x, y, 4, x, y, 60 + random() * 90);
        stain.addColorStop(0, random() < 0.5 ? 'rgba(40,20,0,.17)' : 'rgba(255,240,210,.12)');
        stain.addColorStop(1, 'rgba(0,0,0,0)');
        fillRect(ctx, stain, 0, 0, width, height);
    }
}

function drawTrim({ ctx, width, trimY }, { face, highlight, shadow }) {
    fillRect(ctx, face, 0, trimY - 12, width, 15);
    fillRect(ctx, highlight, 0, trimY - 12, width, 3);
    fillRect(ctx, shadow, 0, trimY + 3, width, 6);
}

function drawWoodPaneling(scene) {
    const { ctx, width, height, trimY, random } = scene;
    fillRect(ctx, '#6d3a20', 0, trimY, width, height);
    for (let x = 0; x < width; x += 48) {
        const shade = random();
        let color = '#6d3a20';
        if (shade < 0.4) color = '#7a4426';
        else if (shade < 0.7) color = '#62331b';
        fillRect(ctx, color, x, trimY, 48, height);
        for (let i = 0; i < 9; i++) {
            const grain = random() < 0.6 ? 'rgba(30,10,0,.3)' : 'rgba(255,190,130,.13)';
            fillRect(ctx, grain, x + 4 + random() * 40, trimY + random() * 150, 3, 20 + random() * 70);
        }
        fillRect(ctx, '#371a0c', x, trimY, 4, height);
    }
    drawTrim(scene, { face: '#8f5530', highlight: '#b3764a', shadow: '#371a0c' });
}

function drawPaintedTrim(scene) {
    drawTrim(scene, { face: '#d9cdb4', highlight: '#f3ead4', shadow: 'rgba(40,0,10,.35)' });
}

function drawWallPanels({ ctx, width, height, wall }) {
    const groove = '#1f3866';
    for (let x = 0; x < width; x += 210) {
        fillRect(ctx, groove, x, 0, 4, height);
        fillRect(ctx, wall.light, x + 4, 0, 3, height);
    }
    for (const y of [260, 530]) {
        fillRect(ctx, groove, 0, y, width, 4);
        fillRect(ctx, wall.light, 0, y + 4, width, 3);
    }
    for (let x = 16; x < width; x += 210) {
        for (const y of [16, 244, 278, 514, 548]) {
            fillRect(ctx, groove, x, y, 6, 6);
            fillRect(ctx, groove, x + 180, y, 6, 6);
        }
    }
}

function drawLighting({ ctx, width, height }) {
    const lamp = ctx.createRadialGradient(width / 2, height * 0.45, 110, width / 2, height * 0.45, 640);
    lamp.addColorStop(0, 'rgba(255,236,196,.24)');
    lamp.addColorStop(0.5, 'rgba(255,240,210,0)');
    lamp.addColorStop(1, 'rgba(10,4,24,.42)');
    fillRect(ctx, lamp, 0, 0, width, height);
    const deskShadow = ctx.createLinearGradient(0, height - 110, 0, height);
    deskShadow.addColorStop(0, 'rgba(0,0,0,0)');
    deskShadow.addColorStop(1, 'rgba(8,2,12,.5)');
    fillRect(ctx, deskShadow, 0, height - 110, width, 110);
}

const PATTERNS_BY_ERA = [drawStripes, drawConfetti, drawChecks, null];
const FINISHES_BY_ERA = [drawWoodPaneling, null, drawPaintedTrim, drawWallPanels];

export function createWallpaperTexture({ id, year, era }) {
    const draw = (ctx, width, height) => {
        const { wall } = rooms[era];
        const random = seededRandom(year * 7 + id.length);
        const scene = { ctx, width, height, wall, random, trimY: height - 180 };
        fillRect(ctx, wall.base, 0, 0, width, height);
        PATTERNS_BY_ERA[era]?.(scene);
        drawPlasterAndStains(scene);
        FINISHES_BY_ERA[era]?.(scene);
        drawLighting(scene);
    };
    return pixelArtTexture([350, 264], [1050, 792], draw, { step: 22 });
}
