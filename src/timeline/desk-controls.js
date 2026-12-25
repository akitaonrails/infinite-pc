import * as THREE from 'three';
import { createWheelSteps } from './wheel-steps.js';

const DRAG_THRESHOLD = 6;
const TOUCH_FLICK_PX = 28;
const TOUCH_FLICK_MS = 340;
// Wheel events count pixels, lines or pages.
const WHEEL_UNIT_PX = [1, 42, 400];

function createPicker({ canvas, camera, stations, shelf, position, onShelf }) {
    const raycaster = new THREE.Raycaster();
    const shelfFront = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.5);

    function normalize(event) {
        const bounds = canvas.getBoundingClientRect();
        return new THREE.Vector2(
            (event.clientX - bounds.left) / bounds.width * 2 - 1,
            1 - (event.clientY - bounds.top) / bounds.height * 2,
        );
    }

    return {
        normalize,
        indexAt(event) {
            raycaster.setFromCamera(normalize(event), camera);
            if (onShelf()) {
                const point = raycaster.ray.intersectPlane(shelfFront, new THREE.Vector3());
                return point ? shelf.indexAt(point) : -1;
            }
            const current = Math.round(position());
            return [current, current - 1, current + 1, current - 2, current + 2]
                .find(index => stations[index] && raycaster.intersectObject(stations[index].model).length) ?? -1;
        },
    };
}

export function attachDeskControls(root, desk, open) {
    const { canvas, stations } = desk;
    const stage = root.querySelector('.timeline-stage');
    const range = root.querySelector('.timeline-range');
    const picker = createPicker(desk);
    let press;
    const wheelStep = createWheelSteps();

    const isEntering = () => root.classList.contains('entering');

    function stepBy(delta) {
        if (!isEntering()) desk.goTo(desk.index() + delta);
    }

    root.querySelector('[data-nav-prev]').addEventListener('click', () => stepBy(-1));
    root.querySelector('[data-nav-next]').addEventListener('click', () => stepBy(1));

    canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        canvas.setPointerCapture(event.pointerId);
        const index = picker.indexAt(event);
        const current = index === desk.index();
        press = {
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            x: event.clientX,
            y: event.clientY,
            time: event.timeStamp,
            index,
            target: desk.target(),
            yaw: current ? stations[index].yaw : 0,
            spins: current && event.pointerType === 'mouse',
            moved: false,
        };
    });

    canvas.addEventListener('pointermove', event => {
        desk.wake(40);
        if (event.pointerType === 'mouse') {
            const { x, y } = picker.normalize(event);
            Object.assign(desk.mouse, { x, y });
            if (!press) {
                const index = picker.indexAt(event);
                desk.hover(index);
                stage.classList.toggle('pointing', index >= 0);
            }
        }
        if (!press || event.pointerId !== press.pointerId) return;
        const dx = event.clientX - press.x;
        if (!press.moved && Math.hypot(dx, event.clientY - press.y) < DRAG_THRESHOLD) return;
        press.moved = true;
        if (desk.onShelf()) return;
        stage.classList.add('dragging');
        if (press.spins) {
            stations[press.index].yaw = press.yaw + dx * 0.008;
        } else {
            const sensitivity = press.pointerType === 'touch' ? 1.55 : 1.8;
            desk.goTo(press.target - dx / canvas.clientWidth * sensitivity, { snap: false });
        }
    });

    function release(event) {
        stage.classList.remove('dragging');
        if (!press || event.pointerId !== press.pointerId) return;
        const { index, moved, spins, target, x, time, pointerType } = press;
        press = undefined;
        if (moved) {
            if (spins || desk.onShelf()) return;
            const dx = event.clientX - x;
            const dt = event.timeStamp - time;
            const distance = desk.target() - target;
            // A quick thumb flick moves one desk even when it covers little of the screen.
            if (pointerType === 'touch' && Math.abs(dx) >= TOUCH_FLICK_PX && dt <= TOUCH_FLICK_MS && Math.abs(distance) < 0.65) {
                desk.goTo(Math.round(target) - Math.sign(dx));
                return;
            }
            const flick = Math.abs(distance) > 0.12 && Math.abs(distance) < 0.5;
            desk.goTo(flick ? Math.round(target) + Math.sign(distance) : desk.target());
        } else if (event.type === 'pointerup' && index >= 0) {
            if (desk.onShelf()) {
                desk.goTo(index, { jump: true });
                desk.setShelf(false);
            } else if (index === desk.index()) {
                open();
            } else {
                desk.goTo(index);
            }
        }
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    // The wheel works over the whole page. With Ctrl it still zooms the browser.
    root.addEventListener('wheel', event => {
        if (event.ctrlKey || event.target.closest('.timeline-details')) return;
        event.preventDefault();
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        const step = wheelStep(delta * WHEEL_UNIT_PX[event.deltaMode], event.timeStamp);
        if (step) stepBy(step);
    }, { passive: false });

    // The keys work without clicking the desk first.
    window.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || isEntering()) return;
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
        const row = desk.onShelf() ? desk.shelf.columns() : 1;
        const step = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -row,
            ArrowDown: row,
            PageUp: -1,
            PageDown: 1,
            a: -1,
            h: -1,
            d: 1,
            l: 1,
        }[key];

        if (step) {
            event.preventDefault();
            stepBy(step);
        } else if (key === 'Home') {
            event.preventDefault();
            desk.goTo(0);
        } else if (key === 'End') {
            event.preventDefault();
            desk.goTo(desk.lastIndex);
        } else if (key === 'Enter' || key === ' ') {
            if (event.target.closest('a, button')) return;
            event.preventDefault();
            if (desk.onShelf()) desk.setShelf(false);
            else open();
        } else if (key === 's') {
            event.preventDefault();
            desk.setShelf(!desk.onShelf());
        } else if (key === 'i') {
            event.preventDefault();
            root.querySelector('.timeline-more').click();
        }
    });

    range.addEventListener('input', () => desk.goTo(Number(range.value), { snap: false }));
    range.addEventListener('change', () => desk.goTo(desk.target()));
}
