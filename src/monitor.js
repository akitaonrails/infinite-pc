export function diskLight(root) {
    const lamp = root.querySelector('.disk-light');
    let timeout;
    return (active = true) => {
        clearTimeout(timeout);
        lamp.classList.toggle('lit', active);
        if (active) timeout = setTimeout(() => lamp.classList.remove('lit'), 160);
    };
}

export function returnToCatalog(root) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    root.querySelector('.power')?.classList.remove('lit');
    root.querySelector('.crt')?.classList.add('shutting-down');
    root.querySelector('[role=status]').textContent = 'PC powered off.';
    setTimeout(() => location.assign('/'), 260);
}

// OS/2 can finish shutdown without dropping power on an AT. Match the
// monochrome text region of its 640 × 480 "Shutdown has completed" panel.
export function os2ShutdownScreen(canvas) {
    if (canvas?.width !== 640 || canvas.height !== 480) return false;
    const { data } = canvas.getContext('2d').getImageData(186, 208, 265, 62);
    let signature = 2166136261;
    for (let index = 0; index < data.length; index += 4) {
        const ink = data[index] < 85 && data[index + 1] < 90 && data[index + 2] > 100;
        signature = Math.imul(signature ^ Number(ink), 16777619);
    }
    return (signature >>> 0) === 0x076ef8d5;
}
