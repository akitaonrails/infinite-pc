import * as THREE from 'three';
import { rooms } from './looks.js';
import { addGroup } from './primitives.js';
import { buildComputer } from './computers.js';
import { STATION_GAP, addDeskAndWall, decorateStation } from './room.js';

export const DESK_FOV = 30;
const fonts = ['800 40px Archivo', '600 40px Archivo', '20px VT323'];

export function createRenderer() {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.shadowMap.enabled = true;
    return renderer;
}

// Signs and posters are painted into textures once, so the fonts have to arrive first.
export function loadFonts() {
    return Promise.race([
        Promise.allSettled(fonts.map(font => document.fonts.load(font))),
        new Promise(resolve => setTimeout(resolve, 2500)),
    ]);
}

// Surroundings used only for soft reflections on plastic and glass.
function createReflections(renderer) {
    const surroundings = new THREE.Scene();
    surroundings.background = new THREE.Color(0x9a8f86);
    const addPanel = (color, brightness, size, position) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color }));
        panel.material.color.multiplyScalar(brightness);
        panel.position.set(...position);
        surroundings.add(panel);
    };
    addPanel(0xffffff, 5, [6, 0.2, 4], [-2, 8, 3]);
    addPanel(0xffffff, 5, [0.2, 5, 4], [-9, 4, 4]);
    addPanel(0x6b3318, 1, [30, 0.2, 30], [0, -3, 0]);
    const generator = new THREE.PMREMGenerator(renderer);
    const { texture } = generator.fromScene(surroundings, 0.05);
    generator.dispose();
    return texture;
}

function addSun(scene) {
    const sun = new THREE.DirectionalLight(0xfffaf0, 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -6, near: 1, far: 50 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    return sun;
}

export function createRoom(renderer, exhibits) {
    const scene = new THREE.Scene();
    scene.environment = createReflections(renderer);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe2cfc6, 1.55));
    const sun = addSun(scene);
    const wall = addDeskAndWall(scene, exhibits);
    const stations = exhibits.map((exhibit, index) => {
        const group = addGroup(scene, index * STATION_GAP);
        const station = { exhibit, group, model: addGroup(group), leds: [], yaw: 0 };
        buildComputer(station);
        decorateStation(station, index, exhibits.length - 1);
        return station;
    });
    return {
        scene,
        sun,
        wall,
        stations,
        wallColors: rooms.map(room => new THREE.Color(room.wall.base)),
    };
}
