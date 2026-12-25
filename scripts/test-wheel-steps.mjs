import assert from 'node:assert/strict';
import test from 'node:test';
import { createWheelSteps } from '../src/timeline/wheel-steps.js';

// A swipe speeds up under the fingers, then fades for about a second after they lift.
function swipe(direction = 1) {
    const deltas = [2, 6, 14, 28, 40, 44, 38, 30];
    for (let momentum = 28; momentum >= 1; momentum *= 0.96) deltas.push(Math.round(momentum));
    return deltas.map(delta => delta * direction);
}

function steps(wheelStep, deltas, start, interval = 16) {
    return deltas.map((delta, index) => wheelStep(delta, start + index * interval)).filter(Boolean);
}

test('One trackpad swipe moves one desk, however long its momentum lasts', () => {
    assert.ok(swipe().reduce((sum, delta) => sum + delta) > 500);
    assert.deepEqual(steps(createWheelSteps(), swipe(), 1000), [1]);
});

test('A second swipe during the momentum of the first moves one more desk', () => {
    const wheelStep = createWheelSteps();
    const first = swipe().slice(0, 40);
    assert.deepEqual(steps(wheelStep, first, 1000), [1]);
    assert.deepEqual(steps(wheelStep, swipe(), 1000 + first.length * 16), [1]);
});

test('A swipe back after a pause moves one desk back', () => {
    const wheelStep = createWheelSteps();
    steps(wheelStep, swipe(), 1000);
    assert.deepEqual(steps(wheelStep, swipe(-1), 4000), [-1]);
});

test('Each notch of a mouse wheel moves one desk', () => {
    assert.deepEqual(steps(createWheelSteps(), [100, 100, 100], 1000, 150), [1, 1, 1]);
});

test('Small wheel movements add up to one desk', () => {
    assert.deepEqual(steps(createWheelSteps(), Array(20).fill(4), 1000, 120), [1]);
});
