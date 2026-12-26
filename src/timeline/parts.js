import * as THREE from 'three';
import { placeholderTexture } from './screens.js';
import {
    BEIGE,
    BEIGE_DARK,
    BLACK,
    GREY,
    GREY_DARK,
    addBox,
    addCylinder,
    addDecal,
    addDisc,
    addGroup,
    addMesh,
    addRoundedBox,
    material,
    sharedGeometry,
} from './primitives.js';

const LED_GREEN = '#5dff4a';

export function addLed(parent, station, x, y, z, color = LED_GREEN) {
    const light = new THREE.MeshBasicMaterial({ color });
    station.leds.push({ light, color });
    addBox(parent, [0.12, 0.06, 0.04], light, x, y, z).castShadow = false;
}

export function addScreen(parent, station, width, height, x, y, z, bulge = 0.1) {
    const geometry = new THREE.PlaneGeometry(width, height, 18, 14);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        const u = (position.getX(i) / width) * 2;
        const v = (position.getY(i) / height) * 2;
        position.setZ(i, bulge * (1 - (u * u + v * v) / 2));
    }
    const mesh = addMesh(parent, geometry, new THREE.MeshBasicMaterial({ map: placeholderTexture(station.exhibit) }), x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    Object.assign(station, { screenMesh: mesh, screenSize: { width, height } });
}

export function addMonitor(
    parent,
    station,
    x,
    y,
    z,
    { scale = 1, color = BEIGE, darkColor = BEIGE_DARK, knobs = false, foot = true, logo } = {},
) {
    const width = 3.7 * scale;
    const height = 3.25 * scale;
    const screenWidth = 2.88 * scale;
    const screenHeight = 2.16 * scale;
    const shell = material(color);
    const darkShell = material(darkColor);
    const monitor = addGroup(parent, x, y, z);

    if (foot) {
        addCylinder(monitor, 1.05 * scale, 0.14, darkShell, 0, 0.07, -0.9);
        addCylinder(monitor, 0.55 * scale, 0.3, darkShell, 0, 0.25, -0.9, 0.8 * scale);
    }

    const centerY = 0.38 + height / 2;
    const bottom = centerY - height / 2;
    const screenY = height / 2 - 0.32 * scale - screenHeight / 2;
    addRoundedBox(monitor, [width, height, 0.7], 0.16, shell, 0, centerY, 0, {
        width: screenWidth,
        height: screenHeight,
        y: screenY,
    });

    const tube = sharedGeometry(`tube ${scale}`, () => {
        const box = new THREE.BoxGeometry(width - 0.24, height - 0.24, 2.3 * scale);
        const { position } = box.attributes;
        for (let i = 0; i < position.count; i++) {
            if (position.getZ(i) >= 0) continue;
            position.setX(i, position.getX(i) * 0.62);
            position.setY(i, position.getY(i) * 0.62 - 0.12);
        }
        box.computeVertexNormals();
        return box;
    });
    addMesh(monitor, tube, darkShell, 0, centerY, -0.33 - 1.15 * scale);

    for (let i = 0; i < 7; i++) {
        const slot = addBox(
            monitor,
            [width * 0.5, 0.03, 0.06],
            material('#6d6248'),
            0,
            centerY + 0.5 * height - 0.13 - i * 0.045,
            -0.8 - i * 0.2,
        );
        slot.castShadow = false;
    }
    addScreen(monitor, station, screenWidth + 0.08, screenHeight + 0.08, 0, centerY + screenY, 0.08);
    addLed(monitor, station, width / 2 - 0.36, bottom + 0.24, 0.36);
    if (logo) {
        const x = -width / 2 + 0.28 + logo.size[0] / 2;
        station.monitorLogo = addDecal(monitor, logo.size, logo.draw, x, bottom + 0.26, 0.36);
    }

    if (knobs) {
        addDisc(monitor, 0.12, 0.12, material(BLACK), width / 2 - 0.8, bottom + 0.26, 0.38);
        addDisc(monitor, 0.12, 0.12, material(BLACK), width / 2 - 1.15, bottom + 0.26, 0.38);
    } else {
        for (let i = 0; i < 4; i++) {
            addBox(monitor, [0.14, 0.07, 0.05], darkShell, width / 2 - 0.7 - i * 0.22, bottom + 0.24, 0.36);
        }
    }
}

function keyboardLayout(rows, functionKeys, firstColumn) {
    const keys = [];
    const addKey = (column, width, z, dark) => keys.push({ column: column + firstColumn, width, z, dark });
    for (let row = 0; row < rows; row++) {
        const z = -0.58 + row * 0.235;
        const isFunctionRow = functionKeys && row === 0;
        if (row === rows - 1) {
            for (const [column, width] of [
                [0, 1.6],
                [1.7, 1.6],
                [3.4, 7.5],
                [11, 1.6],
                [12.7, 1.6],
            ]) {
                addKey(column, width, z, width < 3);
            }
        } else {
            for (let i = 0; i < 14; i++) {
                const isLast = i === 13;
                addKey(isLast ? 13.1 : i, isLast ? 1 : 0.88, z, i === 0 || isLast || (isFunctionRow && i % 4 === 1));
            }
        }
        if (!isFunctionRow) for (let i = 0; i < 4; i++) addKey(18 + i, 0.88, z, i === 3);
        if (row !== rows - 3) for (let i = 0; i < 3; i++) addKey(14.7 + i, 0.88, z, true);
        for (let column = -firstColumn; column < -1; column++) addKey(column, 0.88, z, true);
    }
    return keys;
}

export function addKeyboard(
    parent,
    x,
    z,
    { width = 4.3, color = BEIGE, keyColor = '#ece2c8', darkKeyColor = '#a89a7a', functionKeys = false, leftKeys = false } = {},
) {
    const keyboard = addGroup(parent, x, 0.2, z);
    keyboard.rotation.x = 0.09;
    addRoundedBox(keyboard, [width, 0.24, 1.55], 0.09, material(color), 0, 0, 0);

    // Two extra columns and a gap, for boards with a block of keys on the left.
    const firstColumn = leftKeys ? 2.4 : 0;
    const unit = (width - 0.3) / (22 + firstColumn);
    const keys = keyboardLayout(functionKeys ? 6 : 5, functionKeys, firstColumn);
    const keyGeometry = sharedGeometry('key', () => {
        const box = new THREE.BoxGeometry(1, 0.13, 0.19);
        const { position } = box.attributes;
        for (let i = 0; i < position.count; i++) {
            if (position.getY(i) <= 0) continue;
            position.setX(i, position.getX(i) * 0.84);
            position.setZ(i, position.getZ(i) * 0.8);
        }
        box.computeVertexNormals();
        return box;
    });
    const mesh = new THREE.InstancedMesh(keyGeometry, material('#ffffff', 0.6), keys.length);
    const placement = new THREE.Object3D();
    const light = new THREE.Color(keyColor);
    const dark = new THREE.Color(darkKeyColor);
    keys.forEach((key, i) => {
        placement.position.set(-width / 2 + 0.17 + (key.column + key.width / 2) * unit, 0.17, key.z);
        placement.scale.set(key.width * unit, 1, 1);
        placement.updateMatrix();
        mesh.setMatrixAt(i, placement.matrix);
        mesh.setColorAt(i, key.dark ? dark : light);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    keyboard.add(mesh);
}

function mouseBody() {
    return sharedGeometry('mouse', () => {
        const dome = new THREE.SphereGeometry(0.38, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2);
        dome.scale(0.8, 0.75, 1.3);
        return dome;
    });
}

export function addMouse(parent, x, z, color = BEIGE, darkColor = BEIGE_DARK) {
    addMesh(parent, mouseBody(), material(color), x, 0.02, z);
    addBox(parent, [0.02, 0.02, 0.42], material(darkColor), x, 0.27, z - 0.26);
    addBox(parent, [1.7, 0.03, 1.5], material('#17459e'), x, 0.015, z);
}

// Sun's optical mouse, which only tracks on its own metal pad.
export function addSunMouse(parent, x, z, color, darkColor) {
    addMesh(parent, mouseBody(), material(color), x, 0.02, z);
    // Thin slices of the same shape follow its curve as the gaps between three buttons.
    for (const side of [-0.09, 0.09]) {
        addMesh(parent, mouseBody(), material(darkColor), x + side, 0.02, z - 0.03).scale.set(0.05, 0.99, 0.95);
    }
    addBox(parent, [1.6, 0.03, 1.4], material('#8f959d', 0.35), x, 0.015, z);
}

export function addFloppyDrive525(parent, x, y, z, { fullHeight = false } = {}) {
    const height = fullHeight ? 1.05 : 0.52;
    addBox(parent, [1.55, height, 0.08], material(BLACK), x, y, z);
    addBox(parent, [1.3, 0.07, 0.03], material('#000'), x, y + height * 0.08, z + 0.05);
    addBox(parent, [0.12, 0.32, 0.12], material('#3a3f4a'), x + 0.05, y + height * 0.08, z + 0.08);
    addBox(parent, [0.1, 0.05, 0.03], material('#e02c2c'), x - 0.62, y - height * 0.3, z + 0.05);
}

export function addFloppyDrive35(parent, x, y, z, color = GREY) {
    addBox(parent, [1.15, 0.32, 0.06], material(color), x, y, z);
    addBox(parent, [0.95, 0.05, 0.03], material('#111'), x, y + 0.05, z + 0.03);
    addBox(parent, [0.18, 0.08, 0.06], material(GREY_DARK), x + 0.38, y - 0.08, z + 0.03);
}

export function addCdDrive(parent, x, y, z, color = GREY) {
    addBox(parent, [1.55, 0.44, 0.07], material(color), x, y, z);
    addBox(parent, [1.38, 0.2, 0.04], material(GREY_DARK), x, y + 0.07, z + 0.03);
    addBox(parent, [0.18, 0.07, 0.05], material('#77725f'), x + 0.58, y - 0.13, z + 0.04);
    addBox(parent, [0.09, 0.05, 0.05], material('#ffb800'), x - 0.1, y - 0.13, z + 0.04);
}

export function addVents(parent, width, x, y, z, count = 6, color = '#7d7355') {
    for (let i = 0; i < count; i++) {
        addBox(parent, [width, 0.035, 0.03], material(color), x, y - i * 0.1, z).castShadow = false;
    }
}

export function addSpeaker(parent, x, z, color = BEIGE, height = 1.7) {
    addRoundedBox(parent, [0.95, height, 0.9], 0.14, material(color), x, height / 2, z);
    addDisc(parent, 0.33, 0.05, material('#3a3a36'), x, height * 0.42, z + 0.45);
    addDisc(parent, 0.12, 0.09, material('#77725f'), x, height * 0.42, z + 0.46);
    addDisc(parent, 0.16, 0.05, material('#3a3a36'), x, height * 0.78, z + 0.45);
}

const DISK_COLORS = ['#e8315a', '#2b6cf0', '#ffb800', '#12a35a', '#22262e'];

export function addDiskStack(parent, x, z, { size, count = 6 }) {
    for (let i = 0; i < count; i++) {
        const disk = addGroup(parent, x + Math.sin(i * 5) * 0.07, 0.03 + i * 0.05, z + Math.cos(i * 3) * 0.06);
        disk.rotation.y = Math.sin(i * 7) * 0.25;
        addBox(disk, [size, 0.045, size], material(DISK_COLORS[(i + 3) % 5]), 0, 0, 0);
        if (i < count - 1) continue;
        addBox(disk, [size * 0.7, 0.01, size * 0.4], material('#fff'), 0, 0.03, -size * 0.2);
        const hasHub = size > 0.9;
        if (hasHub) addCylinder(disk, 0.13, 0.012, material('#ddd'), 0, 0.03, size * 0.1);
    }
}

export function addCdStack(parent, x, z) {
    ['#dfe6f2', '#ee4570', '#dfe6f2', '#ffb800'].forEach((color, i) => {
        addBox(parent, [1, 0.07, 0.9], material(color), x + Math.sin(i * 4) * 0.06, 0.04 + i * 0.08, z);
    });
    addCylinder(parent, 0.4, 0.02, material('#cfe6ff', 0.2), x, 0.35, z);
    addCylinder(parent, 0.09, 0.03, material('#444'), x, 0.35, z);
}

export function addMug(parent, x, z, color) {
    addCylinder(parent, 0.28, 0.62, material(color), x, 0.31, z, 0.31);
    addCylinder(parent, 0.26, 0.02, material('#3a1c0c'), x, 0.62, z);
    const handle = sharedGeometry('mug handle', () => new THREE.TorusGeometry(0.17, 0.045, 8, 18));
    addMesh(parent, handle, material(color), x + 0.33, 0.32, z);
}

export function addPlant(parent, x, y, z, scale) {
    const plant = addGroup(parent, x, y, z);
    plant.scale.setScalar(scale);
    addCylinder(plant, 0.24, 0.45, material('#f4efe2'), 0, 0.23, 0, 0.32);
    const leafGeometry = sharedGeometry('leaf', () => {
        const leaf = new THREE.SphereGeometry(0.5, 10, 8);
        leaf.scale(0.2, 1, 0.06);
        leaf.translate(0, 0.5, 0);
        return leaf;
    });
    for (let i = 0; i < 9; i++) {
        const leaf = addMesh(plant, leafGeometry, material(i % 2 ? '#1f9a4c' : '#157a3c'), 0, 0.4, 0);
        leaf.rotation.set(0, i * 2.4, 0.25 + (i % 3) * 0.28, 'YXZ');
        leaf.scale.setScalar(0.75 + (i % 4) * 0.12);
    }
}
