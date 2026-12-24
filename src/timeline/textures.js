import * as THREE from 'three';

// Deterministic random numbers, so the scenery looks the same on every visit.
export function seededRandom(seed) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
}

export function fillPolygon(ctx, color, ...points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
}

export function fillCircle(ctx, color, x, y, radius) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 7);
    ctx.fill();
}

export function fillRect(ctx, color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
}

export function strokeLine(ctx, ...points) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
}

export function canvasTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

const BAYER_8X8 = [
    0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
    22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
    53, 21,
];

function reduceColors(ctx, width, height, { step, dither, alphaCutoff }) {
    const image = ctx.getImageData(0, 0, width, height);
    const { data } = image;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const offset = (BAYER_8X8[(y % 8) * 8 + (x % 8)] / 64 - 0.5) * step * dither;
            for (let channel = 0; channel < 3; channel++) {
                data[i + channel] = Math.round((data[i + channel] + offset) / step) * step;
            }
            data[i + 3] = data[i + 3] > alphaCutoff ? 255 : 0;
        }
    }
    ctx.putImageData(image, 0, 0);
}

// Pixel art: draws in `virtualWidth`×`virtualHeight` units on a smaller canvas, reduces the
// colors with Bayer dithering and scales up without smoothing. `overlay` draws on top of the
// result, in real pixels, so small text stays sharp.
export function pixelArtTexture(
    [width, height],
    [virtualWidth, virtualHeight],
    draw,
    { step = 26, dither = 1, alphaCutoff = 110, overlay } = {},
) {
    const texture = canvasTexture(width, height, ctx => {
        ctx.save();
        ctx.scale(width / virtualWidth, height / virtualHeight);
        draw(ctx, virtualWidth, virtualHeight);
        ctx.restore();
        reduceColors(ctx, width, height, { step, dither, alphaCutoff });
        overlay?.(ctx);
    });
    texture.magFilter = THREE.NearestFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

export function createGrimeTexture() {
    const size = 112;
    const texture = canvasTexture(size, size, ctx => {
        const random = seededRandom(77);
        const position = () => Math.floor(random() * size);
        fillRect(ctx, '#f0f0f0', 0, 0, size, size);
        for (let i = 0; i < 10; i++) {
            const x = random() * size;
            const y = random() * size;
            const radius = 8 + random() * 16;
            ctx.fillStyle = i % 3 ? '#e6e3dd' : '#f7f7f7';
            for (let dx = Math.trunc(-radius); dx < radius; dx++) {
                for (let dy = Math.trunc(-radius); dy < radius; dy++) {
                    const inside = dx * dx + dy * dy < radius * radius * (0.4 + random() * 0.6);
                    if (inside && (dx + dy) % 2) {
                        ctx.fillRect(Math.trunc(x + dx + size) % size, Math.trunc(y + dy + size) % size, 1, 1);
                    }
                }
            }
        }
        for (let i = 0; i < 420; i++) {
            ctx.fillStyle = ['#dedbd3', '#e8e5df', '#fafafa'][Math.floor(random() * 3)];
            ctx.fillRect(position(), position(), 1, 1);
        }
        for (let i = 0; i < 16; i++) {
            ctx.fillStyle = i % 2 ? '#c9c4b8' : '#fff';
            ctx.fillRect(position(), position(), Math.floor(3 + random() * 9), 1);
        }
    });
    texture.anisotropy = 1;
    texture.magFilter = THREE.NearestFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(0.25, 0.25);
    return texture;
}

function drawKnot(ctx, x, y) {
    for (const [radiusX, radiusY, color] of [
        [9, 4, 'rgba(30,8,0,.22)'],
        [6, 3, 'rgba(30,8,0,.3)'],
        [3, 1.5, 'rgba(24,6,0,.6)'],
    ]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y, radiusX, radiusY, 0, 0, 7);
        ctx.fill();
    }
}

export function createWoodTexture([width, height], { rows, colors, seed, ...options }) {
    const drawPlanks = ctx => {
        const random = seededRandom(seed);
        const plankHeight = height / rows;
        for (let row = 0; row < rows; row++) {
            const top = row * plankHeight;
            let x = -Math.floor(random() * 90);
            while (x < width) {
                const length = 100 + Math.floor(random() * 110);
                fillRect(ctx, colors[Math.floor(random() * 3)], x, top, length, plankHeight);
                for (let i = 0; i < plankHeight * 1.5; i++) {
                    ctx.fillStyle = random() < 0.62 ? 'rgba(30,8,0,.2)' : 'rgba(255,205,150,.14)';
                    ctx.fillRect(
                        Math.trunc(x + random() * length),
                        Math.trunc(top + random() * plankHeight),
                        Math.floor(14 + random() * 50),
                        1,
                    );
                }
                if (random() < 0.45) {
                    drawKnot(ctx, Math.trunc(x + 20 + random() * (length - 40)), Math.trunc(top + plankHeight / 2));
                }
                fillRect(ctx, 'rgba(24,6,0,.6)', x, top, 1, plankHeight);
                x += length;
            }
            fillRect(ctx, 'rgba(20,5,0,.65)', 0, top, width, 1);
            fillRect(ctx, 'rgba(255,215,165,.22)', 0, top + 1, width, 1);
        }
    };
    return pixelArtTexture([width, height], [width, height], drawPlanks, { step: 16, ...options });
}
