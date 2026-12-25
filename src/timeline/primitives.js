import * as THREE from 'three';
import { canvasTexture, createGrimeTexture } from './textures.js';

export const BEIGE = '#dccba0';
export const BEIGE_DARK = '#b8a276';
export const GREY = '#d2cebe';
export const GREY_DARK = '#989484';
export const BLACK = '#23262e';
export const BLACK_DARK = '#101216';

const materials = new Map();
const geometries = new Map();
const grime = createGrimeTexture();

// Shared material for a color; anything that isn't glossy gets a worn surface.
export function material(color, roughness = 0.72) {
    const key = `${color}_${roughness}`;
    if (!materials.has(key)) {
        materials.set(
            key,
            new THREE.MeshStandardMaterial({
                color,
                roughness,
                envMapIntensity: 0.45,
                map: roughness >= 0.4 ? grime : null,
            }),
        );
    }
    return materials.get(key);
}

export function sharedGeometry(key, create) {
    if (!geometries.has(key)) geometries.set(key, create());
    return geometries.get(key);
}

export function addMesh(parent, geometry, meshMaterial, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, meshMaterial);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

export function addGroup(parent, x = 0, y = 0, z = 0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
}

function traceRoundedRect(path, width, height, radius) {
    const x = width / 2;
    const y = height / 2;
    path.moveTo(-x + radius, -y);
    path.lineTo(x - radius, -y);
    path.quadraticCurveTo(x, -y, x, -y + radius);
    path.lineTo(x, y - radius);
    path.quadraticCurveTo(x, y, x - radius, y);
    path.lineTo(-x + radius, y);
    path.quadraticCurveTo(-x, y, -x, y - radius);
    path.lineTo(-x, -y + radius);
    path.quadraticCurveTo(-x, -y, -x + radius, -y);
    return path;
}

function createRoundedBoxGeometry(width, height, depth, radius, hole) {
    const bevel = Math.min(0.06, radius * 0.6, height / 5, depth / 4);
    const cornerRadius = Math.max(0.01, Math.min(radius, height / 2 - bevel - 0.001));
    const shape = traceRoundedRect(new THREE.Shape(), width - 2 * bevel, height - 2 * bevel, cornerRadius);
    if (hole) {
        const outline = traceRoundedRect(new THREE.Path(), hole.width + 2 * bevel, hole.height + 2 * bevel, 0.2);
        shape.holes.push(new THREE.Path(outline.getPoints(6).map(({ x, y }) => new THREE.Vector2(x, y + hole.y))));
    }
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: depth - 2 * bevel,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
        curveSegments: 5,
    });
    geometry.translate(0, 0, -(depth - 2 * bevel) / 2);
    return geometry;
}

// Box with rounded front corners. `hole` ({ width, height, y }) cuts an opening through it.
export function addRoundedBox(parent, [width, height, depth], radius, meshMaterial, x, y, z, hole) {
    const key = `rounded-box ${[width, height, depth, radius, hole?.width, hole?.height, hole?.y]}`;
    const geometry = sharedGeometry(key, () => createRoundedBoxGeometry(width, height, depth, radius, hole));
    return addMesh(parent, geometry, meshMaterial, x, y, z);
}

// Box whose UVs match its real size, so the grime texture keeps one scale everywhere.
export function addBox(parent, [width, height, depth], meshMaterial, x, y, z) {
    const geometry = sharedGeometry(`box ${[width, height, depth]}`, () => {
        const box = new THREE.BoxGeometry(width, height, depth);
        const { uv } = box.attributes;
        const verticesPerFace = 4;
        const faceSizes = [
            [depth, height],
            [depth, height],
            [width, depth],
            [width, depth],
            [width, height],
            [width, height],
        ];
        for (let i = 0; i < uv.count; i++) {
            const [scaleU, scaleV] = faceSizes[Math.floor(i / verticesPerFace)];
            uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
        }
        return box;
    });
    return addMesh(parent, geometry, meshMaterial, x, y, z);
}

export function addCylinder(parent, radius, height, meshMaterial, x, y, z, topRadius = radius) {
    const geometry = sharedGeometry(
        `cylinder ${[radius, height, topRadius]}`,
        () => new THREE.CylinderGeometry(topRadius, radius, height, 28),
    );
    return addMesh(parent, geometry, meshMaterial, x, y, z);
}

export function addDisc(parent, radius, depth, meshMaterial, x, y, z) {
    const disc = addCylinder(parent, radius, depth, meshMaterial, x, y, z);
    disc.rotation.x = Math.PI / 2;
    return disc;
}

export function addLedDisplay(parent, text, x, y, z) {
    const map = canvasTexture(128, 64, (ctx, width, height) => {
        ctx.fillStyle = '#1a0505';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#ff4a2e';
        ctx.font = '60px VT323,monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, width / 2, height * 0.54, width * 0.96);
    });
    const display = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map }));
    display.position.set(x, y, z);
    parent.add(display);
}

// Artwork printed on a case. `draw` paints a canvas with 200 pixels per unit.
export function addDecal(parent, [width, height], draw, x, y, z) {
    const map = canvasTexture(width * 200, height * 200, draw);
    const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.72, envMapIntensity: 0.45 }),
    );
    decal.position.set(x, y, z);
    decal.receiveShadow = true;
    parent.add(decal);
    return decal;
}
