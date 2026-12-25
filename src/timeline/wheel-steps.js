const THRESHOLD = 55;
const PAUSE_MS = 220;
const MOMENTUM_GAP_MS = 100;
const SWIPE_MS = 250;

// A trackpad keeps sending a fading stream of wheel events after the fingers lift.
// One swipe moves one desk until that stream pauses or speeds up again.
export function createWheelSteps() {
    let travel = 0;
    let lastTime = 0;
    let lastSize = 0;
    let steppedAt;

    return (delta, time) => {
        const size = Math.abs(delta);
        const gap = time - lastTime;
        const swipedAgain = time - steppedAt > SWIPE_MS && size > 4 && size > lastSize * 2;
        if (gap > PAUSE_MS) travel = 0;
        if (gap > MOMENTUM_GAP_MS || swipedAgain) steppedAt = undefined;
        lastTime = time;
        lastSize = size;
        if (steppedAt !== undefined) return 0;
        travel += delta;
        if (Math.abs(travel) <= THRESHOLD) return 0;
        const step = Math.sign(travel);
        travel = 0;
        steppedAt = time;
        return step;
    };
}
