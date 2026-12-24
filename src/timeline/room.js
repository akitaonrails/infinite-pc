import * as THREE from 'three';
import { rooms } from './looks.js';
import { canvasTexture, createWoodTexture, fillPolygon, fillRect, pixelArtTexture, seededRandom } from './textures.js';
import { addBox, addCylinder, addGroup, addMesh, material, sharedGeometry } from './primitives.js';
import { addPlant } from './parts.js';
import { createCalendarTexture } from './scenery/calendar.js';
import { createPosterTexture } from './scenery/poster.js';
import { createWallpaperTexture } from './scenery/wallpaper.js';
import { createWindowLayers } from './scenery/window-view.js';

// Distance between neighboring machines on the desk.
export const STATION_GAP = 14.6;

const WALL_Z = -4.95;
const WINDOW = { x: -4.95, y: 5.75, width: 2.6, height: 4.1 };
const WINDOW_TEXTURE_SCALE = 0.55;
const WINDOW_CROP = { x: 0.22, y: 0.04 };

export const deskTexture = createWoodTexture([384, 228], {
    rows: 7,
    colors: ['#a9683c', '#9c5d34', '#b47446'],
    seed: 5,
});

const windowReflection = pixelArtTexture(
    [62, 98],
    [62, 98],
    ctx => {
        fillPolygon(ctx, '#fff', [8, 98], [44, 0], [56, 0], [20, 98]);
        fillPolygon(ctx, '#fff', [26, 98], [62, 0], [62, 8], [30, 98]);
    },
    { dither: 0 },
);

const contactShadow = canvasTexture(256, 256, ctx => {
    const gradient = ctx.createRadialGradient(128, 128, 20, 128, 128, 126);
    gradient.addColorStop(0, 'rgba(40,10,0,.55)');
    gradient.addColorStop(0.55, 'rgba(40,10,0,.28)');
    gradient.addColorStop(1, 'rgba(40,10,0,0)');
    fillRect(ctx, gradient, 0, 0, 256, 256);
});

function addPicture(parent, map, [width, height], x, y, z, options) {
    const picture = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshStandardMaterial({ map, roughness: 0.85, envMapIntensity: 0.3, ...options }),
    );
    picture.position.set(x, y, z);
    picture.receiveShadow = true;
    parent.add(picture);
    return picture;
}

function addYear(group, year) {
    const map = pixelArtTexture([200, 100], [768, 384], (ctx, width, height) => {
        ctx.fillStyle = '#f4ecd8';
        ctx.font = '800 330px Archivo,Arial Black,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(year, width / 2, height / 2 + 15, width * 0.96);
        const random = seededRandom(year);
        ctx.globalCompositeOperation = 'source-atop';
        for (let i = 0; i < 500; i++) {
            const color = random() < 0.7 ? 'rgba(120,90,60,.2)' : '#fff';
            fillRect(ctx, color, random() * width, random() * height, 4 + random() * 10, 4);
        }
    });
    const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 2.5),
        new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.95 }),
    );
    sign.position.set(-0.15, 7.6, WALL_Z + 0.03);
    sign.renderOrder = 2;
    group.add(sign);
}

function addWallpaper(station, index, lastIndex) {
    const wallpaper = addPicture(
        station.group,
        createWallpaperTexture(station.exhibit),
        [STATION_GAP, 11],
        0,
        5.5,
        WALL_Z + 0.01,
    );
    station.wallpaper = wallpaper.material;
    const isFirst = index === 0;
    if (!isFirst && index !== lastIndex) return;
    const extension = wallpaper.clone();
    extension.position.x = isFirst ? -STATION_GAP : STATION_GAP;
    station.group.add(extension);
}

function addWindowPane(group, options, z, renderOrder) {
    const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(WINDOW.width, WINDOW.height),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...options }),
    );
    pane.position.set(WINDOW.x, WINDOW.y, z);
    pane.renderOrder = renderOrder;
    group.add(pane);
}

function addWindowView(station) {
    station.windowLayers = createWindowLayers(station.exhibit).map((layer, i) => {
        layer.texture.repeat.set(WINDOW_TEXTURE_SCALE, 0.7);
        layer.texture.offset.set(WINDOW_CROP.x, WINDOW_CROP.y);
        addWindowPane(station.group, { map: layer.texture }, WALL_Z + 0.03 + i * 0.004, 3 + i);
        const parallax = ((layer.distance / (layer.distance + 24)) * WINDOW_TEXTURE_SCALE) / WINDOW.width;
        return { ...layer, parallax, driftX: 0, driftY: 0 };
    });
    addWindowPane(station.group, { map: windowReflection, opacity: 0.13 }, WALL_Z + 0.075, 20);
}

// Shifts the view with the camera and, when `animate` is set, moves clouds, cars and rain.
export function updateWindowView(station, camera, animate) {
    const cameraX = camera.position.x - station.group.position.x - 1.7;
    const cameraY = camera.position.y - 5.1;
    for (const layer of station.windowLayers) {
        if (animate) {
            layer.driftX += layer.velocityX;
            layer.driftY += layer.velocityY;
        }
        layer.texture.offset.set(
            WINDOW_CROP.x - cameraX * layer.parallax * 0.7 + layer.driftX,
            WINDOW_CROP.y - cameraY * layer.parallax * 0.5 + layer.driftY,
        );
    }
}

function addCurtains(group, z, color, rodColor) {
    const { x, y, width, height } = WINDOW;
    const curtainGeometry = sharedGeometry('curtain', () => {
        const geometry = new THREE.PlaneGeometry(1, 1, 40, 1);
        const { position } = geometry.attributes;
        for (let i = 0; i < position.count; i++) position.setZ(i, Math.sin((position.getX(i) + 0.5) * 31) * 0.09);
        geometry.computeVertexNormals();
        return geometry;
    });
    const fabric = material(color, 0.95);
    fabric.side = THREE.DoubleSide;
    for (const side of [-1, 1]) {
        const curtain = addMesh(group, curtainGeometry, fabric, x + side * 1.38, y + 0.02, z + 0.36);
        curtain.scale.set(0.78, height + 0.8, 1);
    }
    const rod = addCylinder(group, 0.05, width + 1.6, material(rodColor, 0.3), x, y + height / 2 + 0.46, z + 0.36);
    rod.rotation.z = Math.PI / 2;
}

function addBlinds(group, z, slats) {
    const { x, y, width, height } = WINDOW;
    const plastic = material('#f7f4ea', 0.5);
    for (let i = 0; i < slats; i++) {
        const slat = addBox(group, [width - 0.06, 0.025, 0.2], plastic, x, y + height / 2 - 0.1 - i * 0.15, z + 0.1);
        slat.rotation.x = 0.5;
    }
    addBox(group, [width, 0.14, 0.24], plastic, x, y + height / 2 - 0.02, z + 0.1);
}

function addWindow(station) {
    const {
        group,
        exhibit: { era, year },
    } = station;
    const { x, y, width, height } = WINDOW;
    const z = WALL_Z + 0.12;
    const isModern = year > 2010;
    const frame = material(['#7a3a18', '#f3efe2', '#ffffff', isModern ? '#1b1f26' : '#dfe4ec'][era], 0.45);

    addWindowView(station);
    for (const side of [-1, 1]) {
        addBox(group, [0.18, height + 0.36, 0.34], frame, x + side * (width / 2 + 0.09), y, z);
        addBox(group, [width, 0.18, 0.34], frame, x, y + side * (height / 2 + 0.09), z);
    }
    if (!isModern) addBox(group, [0.1, height, 0.16], frame, x, y, z);
    if (era < 2) addBox(group, [width, 0.1, 0.16], frame, x, y + 0.5, z);
    addBox(group, [width + 0.8, 0.14, 0.75], frame, x, y - height / 2 - 0.22, z + 0.2);

    if (era === 0) addCurtains(group, z, '#f6e3b4', '#5a2a10');
    else if (era === 2) addCurtains(group, z, '#ffe14a', '#d9d9d9');
    else if (!isModern) addBlinds(group, z, era === 1 ? 9 : 7);

    const sillY = y - height / 2;
    if (era === 0) addCylinder(group, 0.2, 0.5, material('#1f49c8', 0.3), x + 0.5, sillY + 0.1, z + 0.32, 0.12);
    else addPlant(group, x + (era === 2 ? -0.2 : 0.75), sillY - 0.15, z + 0.32, era === 3 ? 0.95 : 0.8);
}

function addPoster({ group, exhibit }) {
    const { build, poster } = exhibit.look;
    const y = build === 'rack' ? 7.5 : 7;
    const holder = addGroup(group, 3.95, y, WALL_Z + 0.03);
    holder.rotation.z = ((exhibit.year % 3) - 1) * 0.018;
    const texture = createPosterTexture(exhibit);
    if (poster.framed) {
        addBox(holder, [2.36, 3.2, 0.1], material(exhibit.year > 2010 ? '#d9b27a' : '#1b1f26', 0.4), 0, 0, 0.04);
        addPicture(holder, texture, [2.16, 2.98], 0, 0, 0.1);
        return;
    }
    addPicture(holder, texture, [2.2, 3.03], 0, 0, 0.03).castShadow = true;
    for (const sideX of [-1, 1]) {
        for (const sideY of [-1, 1]) {
            const tape = addBox(holder, [0.42, 0.15, 0.012], material('#f3e7b4', 0.6), sideX * 1.02, sideY * 1.43, 0.045);
            tape.rotation.z = sideX * sideY * -0.75;
            tape.castShadow = false;
        }
    }
}

function addCalendar({ group, exhibit }) {
    const holder = addGroup(group, 6.05, 6.95, WALL_Z + 0.05);
    addBox(holder, [0.02, 0.32, 0.02], material('#333'), 0, 1.02, 0);
    addPicture(holder, createCalendarTexture(exhibit), [1.38, 1.84], 0, 0, 0.06).castShadow = true;
    addBox(holder, [1.4, 0.09, 0.09], material('#333', 0.4), 0, 0.9, 0.06);
}

function addPowerOutlet(group) {
    addBox(group, [0.42, 0.6, 0.05], material('#fbf6e6', 0.4), -1.95, 2.95, WALL_Z + 0.04);
    addBox(group, [0.05, 0.12, 0.03], material('#222'), -2.03, 2.95, WALL_Z + 0.07);
    addBox(group, [0.05, 0.12, 0.03], material('#222'), -1.87, 2.95, WALL_Z + 0.07);
}

function addContactShadow(group) {
    const shadow = addPicture(group, contactShadow, [9.4, 8], 0, 0.012, -0.1, { transparent: true, depthWrite: false });
    shadow.rotation.x = -Math.PI / 2;
}

export function decorateStation(station, index, lastIndex) {
    addYear(station.group, station.exhibit.year);
    addWallpaper(station, index, lastIndex);
    addWindow(station);
    addPoster(station);
    addCalendar(station);
    addPowerOutlet(station.group);
    addContactShadow(station.group);
}

// The long desk and the wall behind it. Returns the wall material, whose color follows the era.
export function addDeskAndWall(scene, exhibits) {
    const lastIndex = exhibits.length - 1;
    const length = STATION_GAP * lastIndex + 60;
    const middle = (STATION_GAP * lastIndex) / 2;
    deskTexture.repeat.set(length / 16, 1);
    const frontTexture = createWoodTexture([384, 144], {
        rows: 2,
        colors: ['#54301e', '#4e2b1a', '#583321'],
        seed: 9,
        step: 7,
        dither: 0.6,
    });
    frontTexture.repeat.set(length / 16, 4);
    addMesh(
        scene,
        new THREE.BoxGeometry(length, 0.45, 9.5),
        new THREE.MeshStandardMaterial({ map: deskTexture, roughness: 0.62, envMapIntensity: 0.4 }),
        middle,
        -0.225,
        0.05,
    );
    addMesh(
        scene,
        new THREE.BoxGeometry(length, 24, 0.2),
        new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.85, envMapIntensity: 0.25 }),
        middle,
        -12.45,
        4.72,
    );

    const wallMaterial = new THREE.MeshStandardMaterial({
        color: rooms[exhibits[0].era].wall.base,
        roughness: 0.95,
        envMapIntensity: 0.25,
    });
    const wall = addMesh(scene, new THREE.PlaneGeometry(length, 30), wallMaterial, middle, 10, WALL_Z);
    wall.castShadow = false;

    const trim = material('#fbf3df', 0.5);
    addBox(scene, [length, 0.34, 0.3], trim, middle, 11.1, WALL_Z + 0.12).castShadow = false;
    addBox(scene, [length, 0.14, 0.45], trim, middle, 11.32, WALL_Z + 0.18).castShadow = false;
    addBox(scene, [length, 0.4, 0.16], trim, middle, 0.2, WALL_Z + 0.08);

    exhibits.forEach((exhibit, i) => {
        const startsEra = i > 0 && exhibit.era !== exhibits[i - 1].era;
        if (startsEra) addBox(scene, [0.42, 11, 0.24], trim, (i - 0.5) * STATION_GAP, 5.5, WALL_Z + 0.1);
    });
    return wallMaterial;
}
