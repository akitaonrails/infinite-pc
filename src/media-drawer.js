const sprite = '/assets/media-drawer.svg';
const floppy525Sizes = new Set([160, 180, 320, 360, 1200].map(size => size * 1024));
const floppy35Sizes = new Set([720, 1440, 2880].map(size => size * 1024));

export const mediaBins = [
    ['floppy-525', '5¼-inch floppies'],
    ['floppy-35', '3½-inch floppies'],
    ['cd-case', 'CD-ROMs'],
    ['mixed', 'Mixed or unclassified media'],
    ['pending', 'Media archive'],
];

export function mediaFormat({ drive, size, name = '' }) {
    if (drive === 'cdrom') return 'cd-case';
    if (floppy525Sizes.has(size)) return 'floppy-525';
    if (floppy35Sizes.has(size)) return 'floppy-35';
    if (/5¼|\b(?:5\.25|5 1\/4)\s*(?:["″]|-?inch)/i.test(name)) return 'floppy-525';
    if (/3½|\b(?:3\.5|3 1\/2)\s*(?:["″]|-?inch)/i.test(name)) return 'floppy-35';
    return 'mixed';
}

export function mediaBin(disks) {
    const formats = new Set(disks.map(mediaFormat));
    return formats.size === 0 ? 'pending' : formats.size === 1 ? formats.values().next().value : 'mixed';
}

function art(symbol, attributes = '') {
    return `<svg aria-hidden="true" focusable="false" ${attributes}><use href="${sprite}#${symbol}"></use></svg>`;
}

export function mediaFace(format) {
    const symbol = format === 'mixed' || format === 'pending' ? 'floppy-sleeve' : format;
    return `<span class="media-art">
        ${art(symbol, 'class="media-full"')}
        ${art(format === 'cd-case' ? 'cd-sleeve' : 'floppy-sleeve', 'class="media-empty"')}
    </span>`;
}

export function mediaBinMarkup(format, label, contents = '') {
    return `<section class="media-bin" data-media-bin="${format}">
        <h3>${label}</h3><div class="media-bin-slots">${contents}</div>
    </section>`;
}

export function driveArt(drive, loaded) {
    const symbol = drive === 'cdrom' ? 'drive-disc' : 'drive-floppy';
    return `<div class="drive-art" data-drive-art data-loaded="${loaded}">
        ${art('drive-slot', 'class="drive-art-empty"')}
        ${art(symbol, 'class="drive-art-loaded"')}
        <i class="drive-lamp" aria-hidden="true"></i>
    </div>`;
}

export function updateMediaSleeve(card, mounted = []) {
    const details = card.closest('[data-media-disk]');
    if (!details) return;
    const disk = card.querySelector('[data-software-image]').selectedOptions[0];
    if (!disk) return;
    const art = details.querySelector('.media-art');
    const format = disk.dataset.mediaFormat;
    art.querySelector('.media-full use').setAttribute('href', `${sprite}#${format === 'mixed' ? 'floppy-sleeve' : format}`);
    art.querySelector('.media-empty use').setAttribute('href', `${sprite}#${format === 'cd-case' ? 'cd-sleeve' : 'floppy-sleeve'}`);
    const bays = mounted.map(({ destination }) => destination.match(/[A-Z]:/)?.[0] || destination);
    showMediaSleeve(details, mounted.some(item => item.index === disk.value), bays);
}

export function showMediaSleeve(details, empty, bays) {
    const indicator = details.querySelector('[data-media-indicator]');
    indicator.textContent = bays.length ? `Mounted in ${[...new Set(bays)].join(', ')}` : '';
    indicator.hidden = !bays.length;
    details.querySelector('.media-art').classList.toggle('is-empty', empty);
}
