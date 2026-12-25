import './timeline.css';
import { furnishTimeline, rooms } from './looks.js';
import { loadFonts } from './scene.js';
import { createDesk } from './desk.js';
import { attachDeskControls } from './desk-controls.js';

function attachRail(root, exhibits) {
    const lastIndex = exhibits.length - 1;
    const percent = index => index / lastIndex * 100;
    const range = root.querySelector('.timeline-range');
    const fill = root.querySelector('.timeline-fill');
    const year = root.querySelector('.timeline-year');
    const ticks = root.querySelector('.timeline-ticks');
    const tooltip = root.querySelector('.timeline-tooltip');
    const rail = root.querySelector('.timeline-rail');
    const track = root.querySelector('.timeline-track');
    range.max = lastIndex;

    const stops = rooms.flatMap(({ accent }, era) => {
        const members = exhibits.flatMap((exhibit, index) => exhibit.era === era ? [index] : []);
        if (!members.length) return [];
        const edge = index => `${Math.min(100, Math.max(0, percent(index)))}%`;
        return [`${accent} ${edge(members[0] - 0.5)} ${edge(members.at(-1) + 0.5)}`];
    });
    rail.style.setProperty('--timeline-eras', `linear-gradient(90deg, ${stops})`);

    ticks.innerHTML = exhibits.map((exhibit, index) => {
        const firstOfEra = exhibit.era !== exhibits[index - 1]?.era;
        const label = firstOfEra ? `<b data-index="${index}" style="left:${percent(index)}%">${exhibit.year}</b>` : '';
        return `<i style="left:${percent(index)}%"></i>${label}`;
    }).join('');
    const labels = [...ticks.querySelectorAll('b')];

    rail.addEventListener('pointermove', event => {
        const bounds = track.getBoundingClientRect();
        const index = Math.max(0, Math.min(lastIndex, Math.round((event.clientX - bounds.left) / bounds.width * lastIndex)));
        tooltip.textContent = `${exhibits[index].year}  ${exhibits[index].name}`;
        tooltip.style.left = `${Math.max(12, Math.min(88, percent(index)))}%`;
        tooltip.hidden = false;
    });
    for (const name of ['pointerleave', 'pointerup']) {
        rail.addEventListener(name, () => { tooltip.hidden = true; });
    }

    return position => {
        const { year: current, name } = exhibits[Math.round(position)];
        range.value = position;
        range.setAttribute('aria-valuetext', `${current}, ${name}`);
        fill.style.clipPath = `inset(0 ${100 - percent(position)}% 0 0)`;
        year.style.left = `${percent(position)}%`;
        year.textContent = current;
        const clearance = 52 / track.offsetWidth * 100;
        for (const label of labels) {
            const isNear = Math.abs(percent(label.dataset.index) - percent(position)) < clearance;
            label.classList.toggle('covered', isNear || label.textContent === year.textContent);
        }
    };
}

const DEFAULT_EXHIBIT = 'win95';

export async function attachTimeline(root, catalog, { start, details }) {
    const exhibits = furnishTimeline(catalog);
    const name = root.querySelector('.timeline-name');
    const hint = root.querySelector('.timeline-hint');
    const link = root.querySelector('.timeline-open');
    const more = root.querySelector('.timeline-more');
    const card = root.querySelector('.timeline-details');
    const views = [...root.querySelectorAll('[data-view]')];
    const moveRail = attachRail(root, exhibits);
    const atId = id => exhibits.findIndex(exhibit => exhibit.id === id);
    const requested = [location.hash.slice(1), start, DEFAULT_EXHIBIT].map(atId).find(index => index >= 0) ?? 0;
    let shownIndex;
    let sharedIndex;
    let shownPosition;
    let desk;

    function toggleDetails(open) {
        card.hidden = !open;
        more.setAttribute('aria-expanded', String(open));
    }

    function describe(index) {
        const exhibit = exhibits[index];
        name.textContent = exhibit.name;
        hint.textContent = desk?.onShelf() ? `${exhibit.machine}. Click to take a closer look.` : `${exhibit.machine}.`;
        link.href = exhibit.href;
        link.textContent = exhibit.available ? 'Click the PC to use it.' : 'Not available on this site. Read about it.';
        card.innerHTML = details(exhibit);
        root.style.setProperty('--era', rooms[exhibit.era].accent);
    }

    // The address names the desk in view, so a copied link opens on the same machine.
    function share(index) {
        if (index === sharedIndex) return;
        sharedIndex = index;
        const { id } = exhibits[index];
        if (location.hash ? location.hash.slice(1) === id : id === DEFAULT_EXHIBIT) return;
        history.replaceState(history.state, '', `#${id}`);
    }

    function onMove(position, index) {
        if (position === index) share(index);
        if (index !== shownIndex) {
            shownIndex = index;
            describe(index);
        }
        if (position === shownPosition) return;
        shownPosition = position;
        moveRail(position);
    }

    function onView(onShelf) {
        root.classList.toggle('on-shelf', onShelf);
        for (const button of views) button.setAttribute('aria-pressed', String((button.dataset.view === 'shelf') === onShelf));
        describe(shownIndex);
    }

    async function open() {
        toggleDetails(false);
        root.classList.add('entering');
        const { href } = exhibits[desk.index()];
        await desk.enter();
        location.assign(href);
    }

    await loadFonts();
    desk = createDesk(root, exhibits, requested, { onMove, onView });
    attachDeskControls(root, desk, open);
    root.querySelector('.timeline-message').remove();

    link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        open();
    });
    more.addEventListener('click', () => toggleDetails(card.hidden));
    for (const button of views) button.addEventListener('click', () => desk.setShelf(button.dataset.view === 'shelf'));
    root.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (card.hidden) desk.setShelf(false);
        else toggleDetails(false);
    });
    root.addEventListener('pointerdown', event => {
        if (!event.target.closest('.timeline-details, .timeline-more')) toggleDetails(false);
    });
    addEventListener('hashchange', () => {
        const index = atId(location.hash.slice(1));
        if (index >= 0) desk.goTo(index);
    });
    addEventListener('pageshow', event => {
        if (!event.persisted) return;
        root.classList.remove('entering');
        desk.stepBack();
    });
}
