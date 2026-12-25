const THRESHOLD = 55;
const PAUSE_MS = 220;
const MOMENTUM_GAP_MS = 100;
const SWIPE_MS = 250;

// A trackpad keeps sending a fading stream of wheel events after the fingers lift.
// One swipe moves one desk until that stream pauses or speeds up again.
// A mouse wheel has no momentum, so each of its notches moves one desk.
export function createWheelSteps() {
    let travel = 0;
    let lastTime = 0;
    let lastSize = 0;
    let lastSpeed = 0;
    let firstSize = 0;
    let steppedAt;

    return (delta, time) => {
        const size = Math.abs(delta);
        const gap = time - lastTime;
        const speed = size / Math.max(gap, 1);
        if (gap > MOMENTUM_GAP_MS) firstSize = size;
        // A swipe starts small and varies. A mouse starts with a full notch and repeats it.
        const isNotch = firstSize > THRESHOLD && size > 0 && size % firstSize === 0;
        // A busy browser merges events into a larger one that covers more time, so size alone is not enough.
        const spedUp = size > 4 && size > lastSize * 2 && speed > lastSpeed * 2;
        const swipedAgain = time - steppedAt > SWIPE_MS && spedUp;
        if (gap > PAUSE_MS) travel = 0;
        if (gap > MOMENTUM_GAP_MS || swipedAgain || isNotch) steppedAt = undefined;
        lastTime = time;
        lastSize = size;
        lastSpeed = speed;
        if (steppedAt !== undefined) return 0;
        travel += delta;
        if (Math.abs(travel) <= THRESHOLD) return 0;
        const step = Math.sign(travel);
        travel = 0;
        steppedAt = time;
        return step;
    };
}
