import './backdrop.css';
import * as THREE from 'three';
import { furnish } from './looks.js';
import { DESK_FOV, createRenderer, createRoom, loadFonts } from './scene.js';
import { updateWindowView } from './room.js';

// Draws the exhibit's room behind the player, with the 3D monitor lined up with the guest screen.
// The player keeps its own markup, so this only reads the layout and redraws when it changes.
export async function attachBackdrop(root, exhibit) {
    const page = root.closest('.exhibit-page');
    const screen = root.querySelector('.guest-screen');
    if (!screen) return;
    await loadFonts();
    const renderer = createRenderer();
    const furnished = furnish(exhibit);
    const { scene, sun, stations: [station] } = createRoom(renderer, [furnished]);
    const { screenMesh, screenSize } = station;
    const camera = new THREE.PerspectiveCamera(DESK_FOV, 1, 0.1, 420);
    const canvas = renderer.domElement;
    canvas.className = 'exhibit-backdrop';
    canvas.setAttribute('aria-hidden', 'true');
    sun.position.set(-7, 15, 11);
    // The player has its own power lamp, so the ones on the case stay dark.
    for (const { light } of station.leds) light.color.set('#5b4a35');
    // Its controls also cover the part of the monitor that carries a logo.
    station.monitorLogo?.removeFromParent();
    screenMesh.material = new THREE.MeshBasicMaterial({ color: '#101813' });

    function draw() {
        const { innerWidth: width, innerHeight: height } = window;
        const bounds = screen.getBoundingClientRect();
        if (!bounds.width || document.fullscreenElement) return;
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(width, height, false);
        const unit = Math.max(bounds.width / screenSize.width, bounds.height / screenSize.height);
        const distance = height / unit / (2 * Math.tan(DESK_FOV * Math.PI / 360));
        screenMesh.updateWorldMatrix(true, false);
        screenMesh.getWorldQuaternion(camera.quaternion);
        camera.position.set(
            (width / 2 - bounds.left - bounds.width / 2) / unit,
            (bounds.top + bounds.height / 2 - height / 2) / unit,
            distance,
        ).applyMatrix4(screenMesh.matrixWorld);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        updateWindowView(station, camera, false);
        renderer.render(scene, camera);
    }

    page.prepend(canvas);
    page.classList.add('on-desk');
    page.classList.toggle('dark-case', ['aptivaS', 'compaqPortable'].includes(furnished.look.build));
    const observer = new ResizeObserver(draw);
    observer.observe(page);
    observer.observe(screen);
}
