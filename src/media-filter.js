import { escapeHtml } from './escape-html.js';
import { mediaFormat } from './media-drawer.js';
import { softwareCategories, softwareCategory } from './software-categories.js';

const labels = [['', 'All'], ['floppy', 'Floppy'], ['cdrom', 'CD-ROM']];

// Which filters a release belongs under. Titles without media go by their listed kind.
export function mediaKinds(disks, listedKind = '') {
    if (!disks.length) return [/\bCD\b/.test(listedKind) ? 'cdrom' : 'floppy'];
    return [...new Set(disks.map(disk => mediaFormat(disk) === 'cd-case' ? 'cdrom' : 'floppy'))];
}

function buttonFilterMarkup(name, label, options) {
    return `<div class="button-filter" role="group" aria-label="${label}" data-filter="${name}">${options.map(([value, text]) =>
        `<button type="button" data-filter-value="${escapeHtml(value)}" aria-pressed="${!value}">${escapeHtml(text)} <span data-filter-count></span></button>`).join('')}</div>`;
}

export function mediaFilterMarkup() {
    return buttonFilterMarkup('media', 'Media type', labels);
}

// Lists only the categories that `titles` contains.
export function categoryFilterMarkup(titles) {
    const present = new Set(titles.map(softwareCategory));
    return buttonFilterMarkup('category', 'Category', [['', 'All'], ...softwareCategories
        .filter(category => present.has(category)).map(category => [category, category])]);
}

function attachButtonFilter(filter, changed) {
    const buttons = [...filter.querySelectorAll('[data-filter-value]')];
    let selected = '';
    filter.addEventListener('click', event => {
        const button = event.target.closest('[data-filter-value]');
        if (!button) return;
        selected = button.dataset.filterValue;
        for (const item of buttons) item.setAttribute('aria-pressed', item === button);
        changed();
    });
    return {
        accepts: values => !selected || values.includes(selected),
        // `titles` holds the values of every title that passes the other filters.
        count(titles) {
            for (const button of buttons) {
                const value = button.dataset.filterValue;
                button.querySelector('[data-filter-count]').textContent =
                    titles.filter(values => !value || values.includes(value)).length;
            }
        },
    };
}

// Combines the category and media buttons in `root`. `select` takes shelf titles that pass the page's own
// filters, updates the counts, and returns the titles that pass the buttons as well.
export function attachShelfFilters(root, changed) {
    const attach = name => attachButtonFilter(root.querySelector(`[data-filter=${name}]`), changed);
    const media = attach('media');
    const categories = attach('category');
    return {
        select(titles) {
            const inCategory = titles.filter(title => categories.accepts([title.category]));
            const onMedia = titles.filter(title => media.accepts(title.kinds));
            media.count(inCategory.map(title => title.kinds));
            categories.count(onMedia.map(title => [title.category]));
            return inCategory.filter(title => onMedia.includes(title));
        },
    };
}
