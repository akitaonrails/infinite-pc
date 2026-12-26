import { mediaFormat } from './media-drawer.js';

const labels = [['', 'All'], ['floppy', 'Floppy'], ['cdrom', 'CD-ROM']];

// Which filters a release belongs under. Titles without media go by their listed kind.
export function mediaKinds(disks, listedKind = '') {
    if (!disks.length) return [/\bCD\b/.test(listedKind) ? 'cdrom' : 'floppy'];
    return [...new Set(disks.map(disk => mediaFormat(disk) === 'cd-case' ? 'cdrom' : 'floppy'))];
}

export function mediaFilterMarkup() {
    return `<div class="media-filter" role="group" aria-label="Media type">${labels.map(([kind, label]) =>
        `<button type="button" data-media-kind="${kind}" aria-pressed="${!kind}">${label} <span data-media-count></span></button>`).join('')}</div>`;
}

export function attachMediaFilter(filter, changed) {
    const buttons = [...filter.querySelectorAll('[data-media-kind]')];
    let selected = '';
    filter.addEventListener('click', event => {
        const button = event.target.closest('[data-media-kind]');
        if (!button) return;
        selected = button.dataset.mediaKind;
        for (const item of buttons) item.setAttribute('aria-pressed', item === button);
        changed();
    });
    return {
        accepts: kinds => !selected || kinds.includes(selected),
        // `titles` holds the kinds of every title that passes the other filters.
        count(titles) {
            for (const button of buttons) {
                const kind = button.dataset.mediaKind;
                button.querySelector('[data-media-count]').textContent =
                    titles.filter(kinds => !kind || kinds.includes(kind)).length;
            }
        },
    };
}
