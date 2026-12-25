import * as THREE from 'three';
import { canvasTexture, fillRect } from '../textures.js';

const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const RED = '#a8281e';

// Tear-off calendar open on the release day, or on the year when the day is unknown.
export function createCalendarTexture({ year, look }) {
    const [month, day] = look.released || [];
    const texture = canvasTexture(70, 92, (ctx, width, height) => {
        const center = width / 2;
        const write = (text, size, y, color) => {
            ctx.fillStyle = color;
            ctx.font = `800 ${size}px Archivo,Arial,sans-serif`;
            ctx.fillText(text, center, y);
        };
        fillRect(ctx, '#efe6cf', 0, 0, width, height);
        for (let y = height - 14; y < height; y += 2) {
            for (let x = (y / 2) % 2 ? 0 : 2; x < width; x += 4) fillRect(ctx, '#d3c6a6', x, y, 2, 1);
        }
        fillRect(ctx, '#b8b09a', 0, height - 3, width, 1);
        fillRect(ctx, '#b8b09a', 0, height - 6, width, 1);
        fillRect(ctx, RED, 0, 0, width, 25);
        fillRect(ctx, '#c9473a', 0, 0, width, 2);

        ctx.textAlign = 'center';
        write(day ? months[month - 1] : 'YEAR', 17, 19, '#fff');
        if (day) {
            write(day, 42, 62, '#2a2620');
            write(year, 17, 81, RED);
        } else {
            write(year, 27, 60, '#2a2620');
        }
    });
    texture.magFilter = THREE.NearestFilter;
    return texture;
}
