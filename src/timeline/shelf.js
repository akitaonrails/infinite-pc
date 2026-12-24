import * as THREE from 'three';
import { rooms } from './looks.js';
import { canvasTexture } from './textures.js';
import { addBox, addGroup, addMesh, material } from './primitives.js';
import { addPlant } from './parts.js';

// The shelf lives far above the desk, in the same scene.
export const SHELF_Y = 200;

const CELL_WIDTH = 9;
const CELL_HEIGHT = 7.5;
const LIP = 1.3;
const MIN_COLUMNS = 2;
const MAX_COLUMNS = 8;

const BOOK_COLORS = ['#a8433a', '#2f6a8a', '#c9a13a', '#3f7a55', '#6a4a80'];

function addLabel(cell, { year, era, name }) {
    const map = canvasTexture(720, 104, (ctx, width, height) => {
        ctx.textBaseline = 'middle';
        ctx.fillStyle = rooms[era].label;
        ctx.font = '800 74px Archivo,Arial,sans-serif';
        ctx.fillText(year, 16, height / 2 + 4);
        ctx.fillStyle = '#fbf6e6';
        ctx.font = '600 56px Archivo,Arial,sans-serif';
        ctx.fillText(name, 232, height / 2 + 6, width - 250);
    });
    const label = new THREE.Mesh(
        new THREE.PlaneGeometry(CELL_WIDTH - 0.3, 1.257),
        new THREE.MeshBasicMaterial({ map, transparent: true }),
    );
    label.position.set(0, -LIP / 2, 3.67);
    cell.add(label);
}

function addBooks(cell) {
    for (let i = 0; i < 9; i++) {
        const extraHeight = (i * 7) % 4;
        addBox(
            cell,
            [0.55, 2.6 + extraHeight * 0.35, 2],
            material(BOOK_COLORS[i % 5]),
            -2.6 + i * 0.62,
            1.3 + extraHeight * 0.175,
            0,
        );
    }
}

function addCell(shelf, backMaterial) {
    const cell = addGroup(shelf);
    addBox(cell, [CELL_WIDTH, LIP, 0.3], material('#3a1f13'), 0, -LIP / 2, 3.5);
    addBox(cell, [CELL_WIDTH, 0.3, 7.9], material('#a9683c'), 0, -0.15, -0.5);
    for (const side of [-1, 1]) {
        addBox(cell, [0.3, CELL_HEIGHT, 7.9], material('#5a3420'), (side * CELL_WIDTH) / 2, CELL_HEIGHT / 2 - LIP, -0.5);
    }
    const backGeometry = new THREE.PlaneGeometry(CELL_WIDTH, CELL_HEIGHT - LIP);
    const { uv } = backGeometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.19 + uv.getX(i) * 0.616, uv.getY(i) * 0.564);
    addMesh(cell, backGeometry, backMaterial, 0, (CELL_HEIGHT - LIP) / 2, -4.4).castShadow = false;
    return cell;
}

function addSelectionFrame(shelf) {
    const frame = addGroup(shelf);
    const highlight = new THREE.MeshBasicMaterial({ color: '#d8ee6a' });
    const centerY = CELL_HEIGHT / 2 - LIP;
    for (const [width, height, x, y] of [
        [CELL_WIDTH + 0.3, 0.26, 0, CELL_HEIGHT - LIP - 0.05],
        [CELL_WIDTH + 0.3, 0.26, 0, -LIP],
        [0.26, CELL_HEIGHT + 0.2, -CELL_WIDTH / 2, centerY],
        [0.26, CELL_HEIGHT + 0.2, CELL_WIDTH / 2, centerY],
    ]) {
        addBox(frame, [width, height, 0.2], highlight, x, y, 3.8).castShadow = false;
    }
    return frame;
}

export function createShelf(scene, stations) {
    const group = addGroup(scene, 0, SHELF_Y, 0);
    group.visible = false;
    let columns = MIN_COLUMNS;
    let rows = 1;

    const cells = stations.map(station => {
        const cell = addCell(group, station.wallpaper);
        addLabel(cell, station.exhibit);
        return cell;
    });
    // Enough empty cells to complete the last row of any layout.
    const spareCells = Array.from({ length: MAX_COLUMNS - 1 }, (_, i) => {
        const cell = addCell(group, material('#4a2a1a'));
        if (i % 2) addPlant(cell, 0, 0, 0, 2.6);
        else addBooks(cell);
        return cell;
    });

    const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 200),
        new THREE.MeshStandardMaterial({ color: '#2a150d', roughness: 1 }),
    );
    backdrop.position.z = -4.6;
    group.add(backdrop);
    const top = addBox(group, [1, 0.5, 7.9], material('#a9683c'), 0, 0, -0.5);
    const selection = addSelectionFrame(group);

    function cellPosition(index) {
        const column = index % columns;
        const row = Math.floor(index / columns);
        return [
            (column - (columns - 1) / 2) * CELL_WIDTH,
            ((rows - 1) / 2 - row) * CELL_HEIGHT - CELL_HEIGHT / 2 + LIP,
            0,
        ];
    }

    return {
        group,
        cells,
        columns: () => columns,
        // Picks the layout that shows the machines as large as possible. Returns its pixels per scene unit.
        arrange(availableWidth, availableHeight) {
            let best = 0;
            for (let count = MIN_COLUMNS; count <= MAX_COLUMNS; count++) {
                const needed = Math.ceil(stations.length / count);
                const scale = Math.min(
                    availableWidth / (count * CELL_WIDTH + 0.4),
                    availableHeight / (needed * CELL_HEIGHT + 0.6),
                );
                if (scale > best) [best, columns, rows] = [scale, count, needed];
            }
            cells.forEach((cell, i) => cell.position.set(...cellPosition(i)));
            spareCells.forEach((cell, i) => {
                const index = stations.length + i;
                cell.visible = index < columns * rows;
                cell.position.set(...cellPosition(index));
            });
            top.scale.x = columns * CELL_WIDTH + 0.3;
            top.position.y = (rows * CELL_HEIGHT) / 2 + 0.2;
            return best;
        },
        select(index) {
            selection.position.set(...cellPosition(index));
        },
        // Index of the machine at a world position on the front of the shelf, or -1.
        indexAt({ x, y }) {
            const column = Math.floor(x / CELL_WIDTH + columns / 2);
            const row = Math.floor(rows / 2 - (y - SHELF_Y) / CELL_HEIGHT);
            const index = row * columns + column;
            return column >= 0 && column < columns && row >= 0 && index < stations.length ? index : -1;
        },
    };
}
