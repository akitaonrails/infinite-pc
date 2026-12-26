// A VGA card reports vertical retrace for about a millisecond per frame, but v86 reports it for one read.
// Games that change a few palette colors per retrace, such as Sierra's, then need a whole frame for each group.
const retraceMilliseconds = 1;
const inRetrace = 0b1001;

export function holdVerticalRetrace({ io, devices: { vga } }, now = () => performance.now()) {
    let retraceEnd = 0;
    const startRetrace = vga.update_vertical_retrace;
    vga.update_vertical_retrace = function () {
        startRetrace.call(this);
        retraceEnd = now() + retraceMilliseconds;
    };
    for (const port of [0x3ba, 0x3da]) {
        const status = io.ports[port];
        const read = status.read8;
        status.read8 = function (address) {
            const value = read.call(this, address);
            if (!retraceEnd || !vga.graphical_mode) return value;
            if (now() < retraceEnd) return value | inRetrace;
            retraceEnd = 0;
            return value;
        };
    }
}
