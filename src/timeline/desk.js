import * as THREE from 'three';
import { DESK_FOV, createRenderer, createRoom } from './scene.js';
import { STATION_GAP, updateWindowView } from './room.js';
import { SHELF_Y, createShelf } from './shelf.js';
import { loadPreview } from './screens.js';

const SHELF_FOV = 14;
const OUTSIDE_FRAME_MS = 90;
const FADE_MS = 170;
const deskShadow = { left: -17, right: 17, top: 14, bottom: -6, near: 1, far: 50 };
const shelfShadow = { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 140 };

export function createDesk(root, exhibits, start, { onMove, onView }) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = root.querySelector('.timeline-stage');
    const topBar = root.querySelector('.timeline-top');
    const dock = root.querySelector('.timeline-dock');
    const lastIndex = exhibits.length - 1;
    const renderer = createRenderer();
    const { scene, sun, wall, wallColors, stations } = createRoom(renderer, exhibits);
    const shelf = createShelf(scene, stations);
    const glow = new THREE.PointLight(0xffffff, 0, 7, 1.6);
    scene.add(glow);

    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label',
        'A desk with computers in chronological order. Use the arrow keys to travel in time and Enter to use a PC.');
    stage.prepend(canvas);

    const camera = new THREE.PerspectiveCamera(DESK_FOV, 1, 0.5, 420);
    const lookAt = new THREE.Vector3();
    const goalPosition = new THREE.Vector3();
    const goalLookAt = new THREE.Vector3();
    const mouse = { x: 0, y: 0 };
    let cameraPlaced = false;
    let target = start;
    let position = reducedMotion ? start : start + (start > 2 ? -2.5 : 2.5);
    let onShelf = false;
    let entering = false;
    let hovered = -1;
    let shelfScale = 1;
    let framesToRender = 90;
    let lastFrame = performance.now();
    let lastOutsideFrame = 0;
    let fadeTimer;

    const easing = (speed, seconds) => reducedMotion ? 1 : 1 - Math.exp(-seconds * speed);
    // Rendering stops when nothing moves.
    const wake = frames => { framesToRender = Math.max(framesToRender, frames); };

    for (const station of stations) loadPreview(station, () => wake(2));

    function resize() {
        const { clientWidth: width, clientHeight: height } = stage;
        const density = Math.max(1, Math.round(devicePixelRatio));
        // The desk is drawn in larger pixels to match the pixel-art textures.
        const pixelSize = onShelf || width < 700 ? density : density + 1;
        renderer.setPixelRatio(devicePixelRatio / pixelSize);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.fov = onShelf ? SHELF_FOV : DESK_FOV;
        camera.updateProjectionMatrix();
        if (onShelf) shelfScale = shelf.arrange(width - 24, height - topBar.offsetHeight - dock.offsetHeight - 46);
        wake(60);
        if (cameraPlaced) renderer.render(scene, camera);
    }

    function aimAtScreen(tangent) {
        const { screenMesh, screenSize } = stations[target];
        const distance = Math.max(screenSize.height * 1.42 / (2 * tangent), screenSize.width * 1.12 / (2 * tangent * camera.aspect));
        screenMesh.getWorldPosition(goalLookAt);
        screenMesh.getWorldDirection(goalPosition);
        goalPosition.multiplyScalar(distance).add(goalLookAt);
    }

    function aimAtShelf(tangent) {
        const visibleHeight = stage.clientHeight / shelfScale;
        const y = SHELF_Y - (dock.offsetHeight - topBar.offsetHeight) / 2 / shelfScale;
        goalLookAt.set(0, y, 0);
        goalPosition.set(mouse.x * 7, y + visibleHeight * 0.07 + mouse.y * 3, visibleHeight / 2 / tangent + 3.6);
    }

    function aimAtDesk(tangent) {
        const { aspect } = camera;
        const freeHeight = Math.max(0.45, 1 - (dock.offsetHeight + 6) / stage.clientHeight);
        const neededWidth = aspect < 1 ? 8.8 : 10;
        const neededHeight = 10 / freeHeight;
        const distance = Math.max(neededHeight / (2 * tangent), neededWidth / (2 * tangent * aspect));
        const visibleHeight = 2 * tangent * distance;
        const x = position * STATION_GAP;
        const dockOffset = visibleHeight * (1 - freeHeight) / 2;
        const spareHeight = Math.max(0, visibleHeight * freeHeight - 10);
        goalLookAt.set(x, 4.05 - dockOffset + spareHeight * 0.1, 0);
        goalPosition.set(x + 1.7 + mouse.x * 2.4, 5.1 + mouse.y * 1.3, distance + 2);
    }

    function moveCamera(seconds) {
        const tangent = Math.tan(camera.fov * Math.PI / 360);
        if (entering) aimAtScreen(tangent);
        else if (onShelf) aimAtShelf(tangent);
        else aimAtDesk(tangent);
        const ease = cameraPlaced ? easing(7, seconds) : 1;
        cameraPlaced = true;
        camera.position.lerp(goalPosition, ease);
        lookAt.lerp(goalLookAt, ease);
        camera.lookAt(lookAt);
        if (camera.position.distanceTo(goalPosition) > 0.01) wake(2);
    }

    function updateStations(current, seconds, now) {
        const animateOutside = !reducedMotion && !onShelf && !entering && now - lastOutsideFrame > OUTSIDE_FRAME_MS;
        if (animateOutside) {
            lastOutsideFrame = now;
            wake(1);
        }
        const ease = Math.min(1, easing(5.5, seconds) * 2);
        stations.forEach((station, index) => {
            const { group, model } = station;
            group.visible = !onShelf && Math.abs(index - position) < 2;
            if (group.visible) updateWindowView(station, camera, animateOutside);
            const scale = onShelf && index === hovered ? 1.07 : 1;
            if (Math.abs(model.scale.x - scale) > 0.002) {
                model.scale.setScalar(model.scale.x + (scale - model.scale.x) * ease);
                wake(3);
            }
            if (index !== current) station.yaw = 0;
            if (Math.abs(model.rotation.y - station.yaw) > 0.001) {
                model.rotation.y += (station.yaw - model.rotation.y) * ease;
                wake(3);
            }
        });
    }

    function updateLights(station, seconds) {
        wall.color.lerp(wallColors[station.exhibit.era], easing(7, seconds));
        station.screenMesh.getWorldPosition(glow.position);
        glow.position.z += 1.6;
        glow.position.y -= 0.6;
        glow.color.copy(station.glow);
        glow.intensity = onShelf ? 0 : 3;
        if (onShelf) {
            sun.position.set(-26, SHELF_Y + 30, 62);
            sun.target.position.set(0, SHELF_Y, 0);
        } else {
            sun.position.set(camera.position.x - 7, 15, 11);
            sun.target.position.set(camera.position.x, 0, 0);
        }
    }

    function frame(now) {
        // The first timestamp can be older than lastFrame, which would make the elapsed time negative.
        const seconds = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000));
        lastFrame = now;
        const distance = target - position;
        if (Math.abs(distance) > 0.0005) {
            position += distance * easing(5.5, seconds);
            wake(30);
        } else {
            position = target;
        }
        const index = Math.round(position);
        onMove(position, index);
        updateStations(index, seconds, now);
        if (framesToRender <= 0) return;
        framesToRender--;
        moveCamera(seconds);
        updateLights(stations[index], seconds);
        shelf.select(index);
        renderer.render(scene, camera);
    }

    function showShelf(value) {
        onShelf = value;
        shelf.group.visible = value;
        stations.forEach((station, index) => {
            (value ? shelf.cells[index] : station.group).add(station.model);
            station.model.position.z = value ? -0.9 : 0;
            station.model.scale.setScalar(1);
            station.yaw = 0;
        });
        Object.assign(sun.shadow.camera, value ? shelfShadow : deskShadow);
        sun.shadow.camera.updateProjectionMatrix();
        onView(value);
        cameraPlaced = false;
        resize();
    }

    new ResizeObserver(resize).observe(stage);
    resize();
    renderer.setAnimationLoop(frame);

    return {
        canvas,
        camera,
        mouse,
        stations,
        shelf,
        wake,
        lastIndex,
        position: () => position,
        target: () => target,
        index: () => Math.round(target),
        onShelf: () => onShelf,
        goTo(index, { snap = true, jump = false } = {}) {
            target = Math.max(0, Math.min(lastIndex, index));
            if (snap) target = Math.round(target);
            if (jump) position = target;
            wake(90);
        },
        hover(index) { hovered = index; },
        setShelf(value) {
            if (value === onShelf) return;
            clearTimeout(fadeTimer);
            if (reducedMotion) {
                showShelf(value);
                return;
            }
            canvas.style.opacity = 0;
            fadeTimer = setTimeout(() => {
                showShelf(value);
                requestAnimationFrame(() => { canvas.style.opacity = 1; });
            }, FADE_MS);
        },
        // Moves the camera into the current screen. Resolves when the exhibit can take over.
        enter() {
            target = position = Math.round(target);
            stations[target].yaw = 0;
            entering = true;
            wake(90);
            return new Promise(resolve => setTimeout(resolve, reducedMotion ? 0 : 520));
        },
        stepBack() {
            entering = false;
            wake(90);
        },
    };
}
