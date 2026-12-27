import { escapeHtml } from './escape-html.js';
import { exhibitPath } from './pages.js';
import { releaseYear } from './software.js';

// A link such as /1994/msdos-622?software=game/dune-2 powers on that PC and mounts the title in it.
export function softwareLink(exhibit, item) {
    return `${exhibitPath(exhibit)}?software=${encodeURIComponent(item.source).replaceAll('%2F', '/')}`;
}

export function linkedSoftware(search) {
    return new URLSearchParams(search).get('software');
}

// The PC a title opens on when the link does not start from one. Prefers the title's main platform, a PC with
// an installed system, and the first one that is not older than the title.
export function exhibitForSoftware(item, exhibits, isInstalled) {
    const prefer = (choices, test) => choices.some(test) ? choices.filter(test) : choices;
    const choices = prefer(prefer(exhibits, exhibit => exhibit.family === item.families[0]), isInstalled);
    return choices.find(exhibit => exhibit.year >= releaseYear(item)) ?? choices.at(-1);
}

export function shareButton(exhibit, item) {
    const label = escapeHtml(`Share a link that opens ${item.name} on ${exhibit.name}`);
    return `<button class="share-button" type="button" data-share-link="${escapeHtml(softwareLink(exhibit, item))}"
        data-share-title="${escapeHtml(item.name)}" aria-label="${label}" title="${label}">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.4 7 10.6 4M5.4 9l5.2 3" /><circle cx="3.8" cy="8" r="2" /><circle cx="12.2" cy="3.2" r="2" /><circle cx="12.2" cy="12.8" r="2" /></svg>
        <span role="status"></span></button>`;
}

async function share(button) {
    const url = new URL(button.dataset.shareLink, location.origin).href;
    const status = button.querySelector('[role=status]');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ url, title: button.dataset.shareTitle }).catch(() => {});
        return;
    }
    try {
        await navigator.clipboard.writeText(url);
    } catch {
        window.prompt('Copy this link:', url);
        return;
    }
    status.textContent = 'Link copied';
    setTimeout(() => { status.textContent = ''; }, 2000);
}

export function attachShareButtons(root) {
    root.addEventListener('click', event => {
        const button = event.target.closest('[data-share-link]');
        if (!button) return;
        // The button sits in the summary of its card, which must stay as it is.
        event.preventDefault();
        share(button);
    });
}
