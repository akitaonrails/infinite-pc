import { addDecal } from './primitives.js';

const SANS = 'Archivo,Arial,sans-serif';

// Lettering in one color, starting at the left edge of the badge.
export function lettering(text, { color = '#3d3a35', weight = 700, italic = false, family = SANS } = {}) {
    return (ctx, width, height) => {
        ctx.fillStyle = color;
        ctx.font = `${italic ? 'italic ' : ''}${weight} ${height * 0.86}px ${family}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, height * 0.54, width);
    };
}

export const compaqLogo = lettering('COMPAQ', { color: '#c8102e', weight: 800 });

// The eight-bar logo: slab letters cut by seven gaps.
function drawIbmLetters(ctx, x, y, width, height, color) {
    ctx.save();
    ctx.beginPath();
    for (let bar = 0; bar < 8; bar++) ctx.rect(x, y + (bar * height) / 7.7, width, height / 12.5);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.font = `900 ${height * 1.36}px Rockwell,'Roboto Slab','Courier New',serif`;
    ctx.textBaseline = 'alphabetic';
    const letters = ctx.measureText('IBM').width;
    ctx.translate(x, y + height);
    ctx.scale(width / letters, 1);
    ctx.fillText('IBM', 0, 0);
    ctx.lineWidth = height * 0.07;
    ctx.strokeStyle = color;
    ctx.strokeText('IBM', 0, 0);
    ctx.restore();
}

export const ibmLogo = color => (ctx, width, height) => drawIbmLetters(ctx, 0, 0, width, height, color);

export function ibmPlate(ctx, width, height) {
    ctx.fillStyle = '#8d8f92';
    ctx.fillRect(0, 0, width, height);
    drawIbmLetters(ctx, width * 0.14, height * 0.24, width * 0.72, height * 0.52, '#f2f2ee');
}

// The oval badge of the PS/2 and Aptiva years.
export function ibmOval(ctx, width, height) {
    ctx.fillStyle = '#7f8388';
    ctx.beginPath();
    ctx.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    drawIbmLetters(ctx, width * 0.2, height * 0.28, width * 0.6, height * 0.44, '#f2f2ee');
}

// The second letter leans back on its corner.
export const dellLogo = color => (ctx, width, height) => {
    ctx.fillStyle = color;
    ctx.font = `800 ${height * 0.94}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [['D', 0], ['E', -0.4], ['L', 0], ['L', 0]].forEach(([letter, tilt], i) => {
        ctx.save();
        ctx.translate(width * (0.14 + i * 0.235), height * 0.54);
        ctx.rotate(tilt);
        ctx.fillText(letter, 0, 0);
        ctx.restore();
    });
};

export function gatewayLogo(ctx, width, height) {
    // A box with one lit side stands for the G.
    ctx.fillStyle = '#3f8f5a';
    ctx.fillRect(0, height * 0.12, height * 0.72, height * 0.72);
    ctx.fillStyle = '#e9e4d4';
    ctx.fillRect(height * 0.2, height * 0.32, height * 0.52, height * 0.16);
    ctx.translate(height * 0.92, 0);
    lettering('GATEWAY2000', { color: '#3d3a35', weight: 700 })(ctx, width - height * 0.92, height);
}

export function packardBellLogo(ctx, width, height) {
    ctx.fillStyle = '#c8102e';
    ctx.beginPath();
    ctx.arc(height * 0.42, height * 0.5, height * 0.4, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.fillStyle = '#1f49a8';
    ctx.beginPath();
    ctx.arc(height * 0.5, height * 0.5, height * 0.4, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    ctx.translate(height * 1.12, 0);
    lettering('Packard Bell', { color: '#2b2a33' })(ctx, width - height * 1.12, height);
}

// Rows of upright cooling slots. One decal costs less than a box per slot.
export const slots = (columns, { rows = 1, color = '#4a463c', fill = 0.42 } = {}) => (ctx, width, height) => {
    ctx.fillStyle = color;
    const pitch = width / columns;
    const rowHeight = height / rows;
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            ctx.fillRect(column * pitch, row * rowHeight, pitch * fill, rowHeight * (rows > 1 ? 0.8 : 1));
        }
    }
};

// Sits just off the surface at `z`, so the two never flicker through each other.
export function addBadge(parent, draw, size, x, y, z) {
    return addDecal(parent, size, draw, x, y, z + 0.015);
}
