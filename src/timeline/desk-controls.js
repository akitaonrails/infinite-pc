import * as THREE from 'three';

const DRAG_THRESHOLD = 6;
const WHEEL_THRESHOLD = 55;
const WHEEL_PAUSE_MS = 220;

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
    let travel = 0;
    let lastWheel = 0;

    canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        canvas.setPointerCapture(event.pointerId);
        const index = picker.indexAt(event);
        const current = index === desk.index();
        press = {
            x: event.clientX,
            y: event.clientY,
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
        if (!press) return;
        const dx = event.clientX - press.x;
        if (!press.moved && Math.hypot(dx, event.clientY - press.y) < DRAG_THRESHOLD) return;
        press.moved = true;
        if (desk.onShelf()) return;
        stage.classList.add('dragging');
        if (press.spins) stations[press.index].yaw = press.yaw + dx * 0.008;
        else desk.goTo(press.target - dx / canvas.clientWidth * 1.8, { snap: false });
    });

    function release(event) {
        stage.classList.remove('dragging');
        if (!press) return;
        const { index, moved, spins, target } = press;
        press = undefined;
        if (moved) {
            if (spins || desk.onShelf()) return;
            const distance = desk.target() - target;
            const flick = Math.abs(distance) > 0.12 && Math.abs(distance) < 0.5;
            desk.goTo(flick ? Math.round(target) + Math.sign(distance) : desk.target());
        } else if (event.type === 'pointerup' && index >= 0) {
            if (desk.onShelf()) {
                desk.goTo(index, { jump: true });
                desk.setShelf(false);
            } else if (index === desk.index()) open();
            else desk.goTo(index);
        }
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    canvas.addEventListener('wheel', event => {
        event.preventDefault();
        const now = performance.now();
        if (now - lastWheel > WHEEL_PAUSE_MS) travel = 0;
        lastWheel = now;
        travel += Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        if (Math.abs(travel) <= WHEEL_THRESHOLD) return;
        desk.goTo(desk.index() + Math.sign(travel));
        travel = 0;
    }, { passive: false });

    root.addEventListener('keydown', event => {
        if (event.target !== canvas && event.target !== range) return;
        const row = desk.onShelf() ? desk.shelf.columns() : 1;
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[event.key];
        if (step) {
            event.preventDefault();
            const index = desk.index() + step;
            if (index >= 0 && index <= desk.lastIndex) desk.goTo(index);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            if (desk.onShelf()) desk.setShelf(false);
            else open();
        }
    });
    range.addEventListener('input', () => desk.goTo(Number(range.value), { snap: false }));
    range.addEventListener('change', () => desk.goTo(desk.target()));
}
