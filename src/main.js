import catalog from './catalog.json' with { type: 'json' };
import { softwareCategory } from './software-categories.js';
import { collectLibraryMedia, compatibleLibraryMedia, releaseYear, software, softwareFor, visibleSoftwareTitles } from './software.js';
import { attachShareButtons, exhibitForSoftware, linkedSoftware, shareButton } from './software-links.js';
import { attachDrawerDock, attachPowerSwitch } from './workbench.js';
import { floppyDrawer, savedFloppyPicker } from './my-floppies.js';
import { serveBrowserLan } from './network.js';
import { mediaIndexPaths } from './media-catalog.js';
import { mediaUrl } from './media-url.js';
import { periods } from './periods.js';
import { lastExhibit, rememberExhibit } from './last-exhibit.js';
import { drawerIcon } from './icons.js';
import { driveArt, mediaFace, mediaFormat } from './media-drawer.js';
import { attachShelfFilters, categoryFilterMarkup, mediaFilterMarkup, mediaKinds } from './media-filter.js';
import { attachCarousel, carouselMarkup } from './carousel.js';
import { boxColor, coverUrl, isRecreated, loadCovers } from './box-art.js';
import { exhibitPath, pageTitle } from './pages.js';
import { escapeHtml as escape } from './escape-html.js';
import { furnish } from './timeline/looks.js';
import './style.css';
import './media-drawer.css';
import './shelf.css';

const app = document.querySelector('#app');
attachShareButtons(app);
const hostname = 'https://winworldpc.com/product/';
const custom = {
    id: 'custom', name: 'Custom PC', family: 'Custom', engine: 'v86', machine: 'Generic x86 PC',
    ram: 64, video: 8, disk: 128, boot: 'auto', note: 'Choose a bootable floppy, CD, or installed raw IDE disk.',
};

async function loadMedia() {
    // Versioned catalogs extend an existing media release without replacing its index.
    for (const index of mediaIndexPaths) {
        const contents = await fetch(mediaUrl(index))
            .then(response => response.ok ? response.json() : null).catch(() => null);
        if (contents) return contents;
    }
    return {};
}

const previewIndex = ['/', '/catalog'].includes(location.pathname.replace(/\/$/, '') || '/') ? fetch('/runtime/previews/index.json')
    .then(response => response.ok ? response.json() : []).catch(() => []) : [];
const [media, covers] = await Promise.all([loadMedia(), loadCovers()]);
const workbench = media.workbench || {};
const configuredTitles = [...new Map([...software, ...(media.libraryTitles || [])]
    .map(title => [title.source, title])).values()];
const library = collectLibraryMedia(media, configuredTitles);
const titles = visibleSoftwareTitles(configuredTitles, library);

function archiveSource(item) {
    return typeof item.url === 'string' && item.url.startsWith('https://') ? item.url : hostname + item.source;
}

function libraryLink(entry) {
    return entry?.url?.startsWith('/media/objects/') ? mediaUrl(entry.url) : '';
}

const isInstalled = exhibit => Boolean(media[exhibit.id]?.some(item => item.drive === 'hda'));
const exhibitNetwork = exhibit => media[exhibit.id]?.find(item => item.drive === 'hda')?.network;
const mark = '<span class="mark" aria-hidden="true"><b></b><b></b><b></b><b></b></span>';
const navigation = [['/catalog', 'Catalog'], ['/library', 'Software'], ['/run', 'Custom PC'], ['/about', 'About']];
const familyInitials = { DOS: 'C:\\>', Windows: '▦', 'Windows NT': 'NT', 'OS/2': 'OS', Linux: 'Linux', Unix: 'UNIX', Other: 'PC' };

function layout(content, current = '') {
    const nav = ([href, name]) => `<a href="${href}" ${current === name ? 'aria-current="page"' : ''}>${name}</a>`;
    app.innerHTML = `<a class="skip" href="#main">Skip to content</a>
        <header class="site-header"><div class="shell topbar">
            <a class="brand" href="/">${mark}<span>Infinite PC</span></a>
            <nav aria-label="Main navigation">${navigation.map(nav).join('')}</nav>
        </div>
        <div class="site-notice"><p class="shell">Work in progress.
            <a href="https://github.com/akitaonrails/infinite-pc/issues">Share feedback or report a bug on GitHub</a>
            <span><a href="https://github.com/akitaonrails/infinite-pc">View the source</a> or <a href="https://github.com/akitaonrails/infinite-pc/blob/main/docs/asset-hosting.md#docker">self-host with Docker</a>.</span>
        </p></div></header>
        <main id="main" class="shell">${content}</main>
        <footer class="site-footer"><div class="shell"><a href="/">Infinite PC</a><span>A browser archive of the IBM-compatible era.</span><a href="/about">About the archive</a></div></footer>`;
}

function state(exhibit) {
    if (exhibit.engine === 'archive') return ['Archive entry', 'archive'];
    if (exhibit.engine === 'pcem' && !media[exhibit.id]?.length) return ['Private setup', 'archive'];
    if (isInstalled(exhibit)) return ['Ready to boot', 'ready'];
    if (media[exhibit.id]?.some(item => item.drive === 'fda' || item.drive === 'cdrom')) {
        return exhibit.desktopFirst ? ['Installer only', 'installer'] : ['Ready to boot', 'ready'];
    }
    return ['Bring media', 'byo'];
}

function exhibitLink(exhibit) {
    return exhibitPath(exhibit) + (state(exhibit)[1] === 'installer' ? '?install=1' : '');
}

function exhibitPreview(exhibit, previews) {
    return exhibit.preview || (previews.has(exhibit.id) ? `/runtime/previews/${exhibit.id}.webp` : '');
}

function exhibitCard(exhibit, previews) {
    const setup = state(exhibit)[1] === 'installer';
    const family = exhibit.family.toLowerCase().replace(/\W/g, '');
    const preview = exhibitPreview(exhibit, previews);
    return `<article class="card">
        <a href="${exhibitLink(exhibit)}" class="crt catalog-crt" aria-label="${setup ? 'Open setup for' : 'Open'} ${escape(exhibit.name)}">
            <div class="bezel"><div class="catalog-screen ${family}" aria-hidden="true">
                ${preview
                    ? `<img src="${escape(preview)}" alt="" width="480" height="360" loading="lazy" decoding="async">`
                    : `<span>${familyInitials[exhibit.family]}</span>`}
            </div></div>
            <div class="catalog-bezel" aria-hidden="true"><span>${escape(exhibit.family)}</span><i class="power lit"></i></div>
        </a>
        <div><span class="card-year">${exhibit.year}</span><h3>${escape(exhibit.name)}</h3></div>
        <p>${escape(exhibit.description)}</p>
    </article>`;
}

function home(previews) {
    layout(`<section id="catalog" class="catalog">
        <h1 class="sr-only">Operating systems</h1>
        <div class="toolbar"><div class="tabs" aria-label="Filter by era">
            <button type="button" class="button" aria-pressed="true" data-era="all">All eras</button>
            ${periods.map(era => `<button type="button" class="button" aria-pressed="false" data-era="${era.id}">${era.label}</button>`).join('')}
        </div><label class="search"><span class="sr-only">Search operating systems</span><input type="search" placeholder="Search operating systems…"></label></div>
        <p id="result-count" class="sr-only" aria-live="polite"></p><div id="exhibits"></div>
    </section>`, 'Catalog');
    let era = 'all';
    const search = document.querySelector('input[type=search]');
    const tabs = [...document.querySelectorAll('[data-era]')];
    const exhibits = document.querySelector('#exhibits');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    let eraTransition;
    function filter() {
        let count = 0;
        const query = search.value.trim().toLowerCase();
        const groups = periods.filter(period => era === 'all' || period.id === era).map(period => {
            const matches = catalog.filter(exhibit => exhibit.year >= period.start && exhibit.year <= period.end
                && [exhibit.name, exhibit.family, exhibit.machine, exhibit.year].join(' ').toLowerCase().includes(query));
            count += matches.length;
            return matches.length ? `<section class="era era-${period.id}"><div class="era-heading"><span>${period.label}</span><h2>${period.title}</h2></div>
                <div class="grid">${matches.map(exhibit => exhibitCard(exhibit, previews)).join('')}</div></section>` : '';
        }).join('');
        exhibits.innerHTML = groups || '<p class="notice">No operating systems match your search.</p>';
        document.querySelector('#result-count').textContent = `${count} ${count === 1 ? 'exhibit' : 'exhibits'}`;
    }
    tabs.forEach(tab => tab.addEventListener('click', () => {
        if (era === tab.dataset.era) return;
        era = tab.dataset.era;
        tabs.forEach(button => button.setAttribute('aria-pressed', String(button === tab)));
        eraTransition?.skipTransition();
        if (!motion.matches || !document.startViewTransition) {
            filter();
            return;
        }
        document.documentElement.classList.add('switching-era');
        const transition = document.startViewTransition(filter);
        eraTransition = transition;
        const clear = () => {
            if (eraTransition !== transition) return;
            document.documentElement.classList.remove('switching-era');
            eraTransition = undefined;
        };
        transition.finished.then(clear, clear);
    }));
    search.addEventListener('input', () => {
        eraTransition?.skipTransition();
        filter();
    });
    filter();
}

function timelineDetails(exhibit) {
    const [label, kind] = state(exhibit);
    return `<p>${escape(exhibit.description)}</p>
        <dl><div><dt>Hardware</dt><dd>${escape(exhibit.machine)}</dd></div>
        <div><dt>Family</dt><dd>${escape(exhibit.family)}</dd></div>
        <div><dt>Guest RAM</dt><dd>${memoryLabel(exhibit.ram)}</dd></div>
        <div><dt>Disk</dt><dd>${exhibit.disk ? `${exhibit.disk} MiB` : 'Floppy only'}</dd></div></dl>
        <span class="status ${kind}">${label}</span>`;
}

async function timeline(previews) {
    app.innerHTML = `<main id="main" class="timeline">
        <div class="timeline-stage"><p class="timeline-message" role="status">Setting up the desk…</p>
            <button type="button" class="timeline-arrow prev" data-nav-prev aria-label="Previous PC" title="Previous PC (←)">‹</button>
            <button type="button" class="timeline-arrow next" data-nav-next aria-label="Next PC" title="Next PC (→)">›</button>
        </div>
        <header class="timeline-top">
            <a class="timeline-brand" href="/">${mark}<span>Infinite PC</span></a>
            <nav aria-label="Main navigation">${navigation.map(([href, name]) => `<a href="${href}">${name}</a>`).join('')}</nav>
            <div class="timeline-views" role="group" aria-label="View">
                <button type="button" data-view="desk" aria-pressed="true">Desk</button>
                <button type="button" data-view="shelf" aria-pressed="false">Shelf</button>
            </div>
            <p class="timeline-notice">Work in progress. <a href="https://github.com/akitaonrails/infinite-pc/issues">Share feedback or report a bug</a></p>
        </header>
        <section class="timeline-dock" aria-label="Timeline">
            <div class="timeline-details" id="timeline-details" hidden></div>
            <div class="timeline-title">
                <h1 class="timeline-name" aria-live="polite"></h1>
                <button type="button" class="timeline-more" aria-label="Machine details" aria-expanded="false" aria-controls="timeline-details">
                    <svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9" /><path d="M11 10v6M11 6v2" /></svg>
                </button>
            </div>
            <p class="timeline-caption"><span class="timeline-hint"></span> <a class="timeline-open" href="/catalog"></a></p>
            <div class="timeline-rail">
                <div class="timeline-track"></div><div class="timeline-fill"></div><div class="timeline-ticks" aria-hidden="true"></div>
                <span class="timeline-year" aria-hidden="true"></span><span class="timeline-tooltip" aria-hidden="true" hidden></span>
                <input type="range" class="timeline-range" min="0" step="0.01" aria-label="Year">
            </div>
        </section></main>`;
    const exhibits = catalog.map(exhibit => ({
        ...exhibit, href: exhibitLink(exhibit), preview: exhibitPreview(exhibit, previews),
        available: state(exhibit)[0] !== 'Private setup',
    }));
    try {
        const { attachTimeline } = await import('./timeline/timeline.js');
        await attachTimeline(app.querySelector('.timeline'), exhibits, { start: lastExhibit(), details: timelineDetails });
    } catch {
        // The catalog covers the same exhibits when the browser has no WebGL.
        home(previews);
    }
}

function softwareLabel(item) {
    return item.gameYear ? `${item.gameYear} / Game / ${item.kind}` : item.kind;
}

function boxFace(item, format, sharedOn) {
    const cover = coverUrl(covers, item.source);
    const front = cover
        ? `<img src="${escape(cover)}" alt="" loading="lazy" decoding="async">`
        : `<span class="box-title" aria-hidden="true">${escape(item.name)}</span>`;
    return `<span class="box-face ${cover ? 'has-cover' : 'is-generic'}" data-format="${format}" style="--box: ${boxColor(item.source)}">
        ${front}${mediaFace(format)}
        <span class="media-indicator" data-media-indicator hidden></span>
    </span>
    <span class="media-caption"><span class="media-label">${escape(item.name)}</span>${sharedOn ? shareButton(sharedOn, item) : ''}</span>`;
}

function recreatedNote(item) {
    return isRecreated(covers, item.source) ? '<p class="recreated-note">AI-drawn box, not the original artwork.</p>' : '';
}

function softwareCard(item, index, { exhibit, disks, available, entries, defaultFloppy }) {
    const floppies = disks.some(media => media.drive === 'fda' || media.drive === 'fdb');
    const preferred = disks[item.preferredDisk] || disks[0];
    const format = preferred ? mediaFormat(preferred) : 'pending';
    const url = archiveSource(item);
    return `<details class="software-card media-card" name="software-media" data-media-disk="${index}">
        <summary class="media-tab">${boxFace(item, format, disks.length && exhibit !== custom && exhibit)}</summary>
        <div class="media-controls">
            <span class="card-year">${escape(softwareLabel(item))}</span>
            <p>${escape(item.note)}</p>${recreatedNote(item)}
            ${disks.length ? `<div class="software-mount">
                <label>Disk <select data-software-image data-runtime disabled>
                    ${disks.map(media => `<option data-media-format="${mediaFormat(media)}" value="${entries.indexOf(media)}"${media === preferred ? ' selected' : ''}>${escape(media.name)}</option>`).join('')}
                </select></label>
                ${floppies ? `<label>Floppy drive <select data-software-drive data-runtime disabled><option value="fda">A:</option><option value="fdb"${defaultFloppy === 'fdb' ? ' selected' : ''}>B:</option></select></label>` : ''}
                <div class="media-buttons">
                    <button class="button small" type="button" data-runtime disabled data-action="mount-software">${floppies ? 'Mount disk' : 'Mount CD'}</button>
                    <button class="button small" type="button" data-open-drive hidden>Show in Disk drives</button>
                    ${disks.length > 1 ? '<button class="button small" type="button" data-runtime disabled data-action="mount-software-next" hidden>Mount next disk</button>' : ''}
                </div><p class="software-mount-status" aria-live="polite"></p>
            </div>` : `<span class="status ${available.length ? 'ready' : 'byo'}">${available.length ? 'In the media library' : 'Media pending'}</span>`}
            <a href="${escape(url)}" target="_blank" rel="noreferrer">Release information <span aria-hidden="true">↗</span></a>
        </div>
    </details>`;
}

// The titles an exhibit can use, oldest first, with the disks its drives accept.
function softwareShelf(suggested, entries, drives) {
    return suggested.map(item => {
        const available = library.filter(media => media.software === item.source);
        const disks = compatibleLibraryMedia(available, drives).filter(media => entries.includes(media));
        return { item, available, disks, kinds: mediaKinds(disks, item.kind), category: softwareCategory(item), search: softwareSearchText(item) };
    }).sort((a, b) => releaseYear(a.item) - releaseYear(b.item) || a.item.name.localeCompare(b.item.name));
}

function attachSoftwareShelf(drawer, shelf) {
    const search = drawer.querySelector('input[type=search]');
    const cards = [...drawer.querySelectorAll('[data-media-disk]')];
    const empty = drawer.querySelector('[data-software-empty]');
    const carousel = attachCarousel(drawer.querySelector('[data-carousel]'), drawer);
    const filters = attachShelfFilters(drawer, filter);
    function filter() {
        const words = search.value.toLowerCase().trim().split(/\s+/);
        const matches = new Set(filters.select(shelf.filter(({ search: text }) => words.every(word => text.includes(word)))));
        for (const card of cards) {
            card.hidden = !matches.has(shelf[Number(card.dataset.mediaDisk)]);
            if (card.hidden) card.open = false;
        }
        empty.textContent = cards.some(card => !card.hidden) ? '' : 'No software matches your search.';
        carousel.reset();
    }
    search.addEventListener('input', filter);
    filter();
}

// Opens the card of the title a link names and explains how to start it. Returns the card's mount button.
function showLinkedSoftware(root, shelf, source) {
    const index = shelf.findIndex(({ item, disks }) => item.source === source && disks.length);
    const hint = document.createElement('p');
    hint.className = 'player-status linked-software';
    root.querySelector('.player-stage').append(hint);
    if (index < 0) {
        hint.textContent = 'The software in this link is not available on this PC.';
        return undefined;
    }
    const { item } = shelf[index];
    hint.innerHTML = `<strong>${escape(item.name)}:</strong> ${escape(item.note)}`;
    const card = root.querySelector(`#software [data-media-disk="${index}"]`);
    card.open = true;
    root.querySelector('#software').addEventListener('toggle', () => card.scrollIntoView({ block: 'nearest' }), { once: true });
    return card.querySelector('[data-action=mount-software]');
}

function driveFace(drive, label, initial) {
    return `<div class="drive-face"><strong data-drive-label>${label}</strong>${driveArt(drive, Boolean(initial))}
        <span data-mounted="${drive}" aria-live="polite">${initial ? escape(initial.name) : 'Empty'}</span></div>`;
}

function softwareSearchText(item) {
    return [item.name, softwareLabel(item), item.note].join(' ').toLowerCase();
}

function installerDisks(entries, owned) {
    const disks = owned.filter(item => item.drive === 'fda')
        .map(item => entries.find(candidate => candidate.url === item.url))
        .filter(Boolean);
    if (disks.length < 2) return '';
    return `<div class="software-mount installer-disks" data-mounted-index="0" data-mounted-drive="fda">
        <label>Installation floppy <select data-software-image data-runtime disabled>
            ${disks.map(media => `<option value="${entries.indexOf(media)}">${escape(media.name)}</option>`).join('')}
        </select></label>
        <div class="media-buttons">
            <button class="button small" type="button" data-runtime disabled data-action="mount-software">Mount disk in A:</button>
            <button class="button small" type="button" data-runtime disabled data-action="mount-software-next">Mount next disk</button>
        </div><p class="software-mount-status" aria-live="polite"></p>
    </div>`;
}

function drives(cdLetter) {
    return [
        ['fda', 'Floppy A:', '.img,.ima,.dsk'],
        ['fdb', 'Floppy B:', '.img,.ima,.dsk'],
        ['cdrom', cdLetter ? `CD-ROM (${cdLetter})` : 'CD-ROM', '.iso'],
    ].map(([drive, label, accept]) => `<div class="drive">${driveFace(drive, label)}
        <div class="drive-actions">${savedFloppyPicker(drive)}<label class="file-label"><span class="sr-only">Mount local ${label} image</span><input type="file" accept="${accept}" data-mount="${drive}" data-runtime disabled></label>
        <button class="button small" type="button" data-drive-media disabled data-action="eject" data-drive="${drive}">Eject</button>
        ${drive !== 'cdrom' ? `<button class="button small" type="button" data-drive-media disabled data-action="export" data-drive="${drive}">Export image</button>` : ''}</div></div>`).join('');
}

function memoryLabel(size) {
    return size < 1 ? `${size * 1024} KiB` : `${size} MiB`;
}

function profile(exhibit) {
    return `<div class="profile"><dl><div><dt>${exhibit.engine === 'pcem' ? 'Emulated hardware' : 'Period reference'}</dt><dd>${escape(exhibit.machine)}</dd></div>
        <div><dt>Guest RAM</dt><dd>${memoryLabel(exhibit.ram)}</dd></div><div><dt>Video RAM</dt><dd>${memoryLabel(exhibit.video)}</dd></div>
        <div><dt>Suggested disk</dt><dd>${exhibit.disk ? `${exhibit.disk} MiB` : 'Floppy only'}</dd></div></dl>
        <p>${escape(exhibit.note)}</p></div>`;
}

function monitor(exhibit, contents, power, hasSoftware, cleanBoot = false) {
    const family = exhibit.family;
    const badge = family === 'DOS'
        ? (exhibit.name.match(/^(IBM PC DOS|MS-DOS|PC DOS|DR DOS)/)?.[0] || 'DOS')
        : family === 'Windows NT' ? 'Windows NT' : family === 'OS/2' && exhibit.name.includes('Warp') ? 'OS/2 Warp' : family;
    const windows = family.startsWith('Windows');
    return `<div class="crt"><div class="bezel">${contents}</div>
        <svg class="crt-filter" aria-hidden="true" width="0" height="0">
            <defs><filter id="crt-screen-warp" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
                <!-- The map bows the raster vertically across its width, with a smaller horizontal shift. -->
                <feImage href="/assets/crt-displacement.png" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="displacement" />
                <!-- The beam's soft spot rounds the steps left where the bend skips a pixel. -->
                <feGaussianBlur in="SourceGraphic" stdDeviation=".0004 .0005" result="beam" />
                <feDisplacementMap in="beam" in2="displacement" scale=".018" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id="crt-screen-glow" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
                <!-- Bright phosphors spill a tight glow around the beam and a faint, wide one through the glass. -->
                <feComponentTransfer in="SourceGraphic" result="light">
                    <feFuncR type="gamma" exponent="2.2" /><feFuncG type="gamma" exponent="2.2" /><feFuncB type="gamma" exponent="2.2" />
                </feComponentTransfer>
                <feGaussianBlur in="light" stdDeviation=".0018 .0024" result="beam" />
                <feGaussianBlur in="light" stdDeviation=".014 .0187" result="glass" />
                <feComposite in="beam" in2="glass" operator="arithmetic" k1="0" k2=".16" k3=".05" k4="0" result="glow" />
                <feBlend in="SourceGraphic" in2="glow" mode="screen" />
            </filter></defs>
        </svg>
        <div class="crt-bottom">
            <details class="crt-menu">
                <summary class="crt-home" aria-label="Infinite PC menu"><span aria-hidden="true">⌂</span><span>Infinite PC</span><span aria-hidden="true">▴</span></summary>
                <div class="crt-menu-panel">
                    <a href="/">Home</a>
                    <button type="button" data-monitor="settings">Settings…</button>
                    <button type="button" data-monitor="drawer" data-drawer="disk-drives">Disk drives…</button>
                    ${hasSoftware ? '<button type="button" data-monitor="drawer" data-drawer="software">Software library…</button>' : ''}
                    <hr>
                    <button type="button" data-monitor="fullscreen" data-runtime disabled>Fullscreen</button>
                    <button type="button" data-monitor="save" data-runtime disabled>Save screenshot</button>
                    <button type="button" data-monitor="copy" data-runtime disabled>Copy screenshot</button>
                    <button type="button" data-monitor="keys" data-runtime disabled>Send Ctrl+Alt+Del</button>
                </div>
            </details>
            <span class="crt-emblem">${windows
                ? '<span class="crt-flag" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : ''}
            ${family === 'OS/2' ? `<span class="crt-os2">OS/2</span>${badge.includes('Warp') ? '<b>Warp</b>' : ''}` : escape(badge)}</span>
            <div class="crt-switch"><span class="disk-indicator" aria-hidden="true">HDD <i class="disk-light"></i></span>
                <span class="power" aria-hidden="true"></span>${power}
                <button type="button" class="reset-switch" aria-label="Reset PC" title="Reset PC"
                    data-action="restart" data-runtime disabled>↻</button></div></div>
        <dialog class="monitor-settings" aria-labelledby="monitor-settings-title">
            <form method="dialog">
                <h2 id="monitor-settings-title">Monitor settings</h2>
                <label for="display-scaling">Display scaling</label>
                <select id="display-scaling" name="scaling">
                    <option value="auto">Automatic</option>
                    <option value="sharp">Sharp pixels</option>
                    <option value="integer">Integer scaling</option>
                    <option value="smooth">Smooth</option>
                </select>
                <label for="mouse-speed">Mouse sensitivity</label>
                <select id="mouse-speed" name="mouseSpeed">
                    <option value="auto">Automatic</option>
                    <option value="0.25">25%</option>
                    <option value="0.5">50%</option>
                    <option value="0.75">75%</option>
                    <option value="1">100%</option>
                    <option value="1.5">150%</option>
                    <option value="2">200%</option>
                </select>
                <label class="monitor-check"><input type="checkbox" name="muted"> Mute guest audio</label>
                <label class="monitor-check"><input type="checkbox" name="diskSound" checked> Mechanical hard drive sound</label>
                <label class="monitor-check"><input type="checkbox" name="removableSound" checked> Floppy and CD-ROM sounds</label>
                <label class="monitor-check"><input type="checkbox" name="crtCurvature" checked> Trinitron-style curved glass</label>
                <label class="monitor-check"><input type="checkbox" name="crtScanlines" checked> CRT scanlines and phosphor stripes</label>
                <label class="monitor-check"><input type="checkbox" name="crtGlow" checked> CRT glow</label>
                ${exhibit.phosphor ? `<label for="monitor-phosphor">DOS monitor phosphor</label>
                <select id="monitor-phosphor" name="phosphor" data-default="${exhibit.phosphor}">
                    <option value="auto">Period default</option>
                    <option value="green">Green monochrome</option>
                    <option value="amber">Amber monochrome (Hercules-style)</option>
                    <option value="color">Original colors</option>
                </select>` : ''}
                <fieldset class="session-settings">
                    <legend>Session recovery</legend>
                    <label class="monitor-check"><input type="checkbox" name="saveStates" checked disabled> Save and resume running sessions</label>
                    <div class="session-settings-actions">
                        <button type="button" class="button small" data-monitor="clear-states" disabled>Clear save states</button>
                        <button type="button" class="button small" data-monitor="refresh-cache">Refresh media cache</button>
                    </div>
                    <p aria-live="polite" data-recovery-status></p>
                    ${exhibit.id === 'win95' && !cleanBoot ? '<p><a href="?clean=1" target="_blank" rel="noopener">Open a temporary clean copy ↗</a></p>' : ''}
                </fieldset>
                <div class="monitor-settings-actions">
                    <button type="button" class="button" data-monitor="drawer" data-drawer="${exhibit.engine === 'pcem' ? 'pcem-tools' : 'boot-settings'}">${exhibit.engine === 'pcem' ? 'PCem tools…' : 'Boot options…'}</button>
                    <button class="button primary">Done</button>
                </div>
            </form>
        </dialog></div>`;
}

function drawer(label, contents, { id = '', open = false } = {}) {
    return `<details class="drawer" name="pc-drawers"${id ? ` id="${id}"` : ''}${open ? ' open' : ''}>
        <summary>${drawerIcon(label)}${label}</summary><section class="drawer-tray" aria-label="${label}">
            <header class="drawer-heading"><h2>${label}</h2><button type="button" data-close-drawer aria-label="Close ${label.toLowerCase()}">×</button></header>
            <div class="drawer-content">${contents}</div>
        </section></details>`;
}

function powerControl(installerOnly) {
    if (installerOnly) return '<a class="button small" href="?install=1">Open setup</a>';
    return `<div class="power-control">
        <button class="power-rocker" type="button" data-power aria-label="Power on" aria-expanded="false" aria-controls="power-options" disabled>
            <span aria-hidden="true">I</span><span aria-hidden="true">O</span>
        </button>
        <div id="power-options" class="crt-menu-panel power-options" role="group" aria-label="Power options" hidden>
            <button type="button" data-runtime disabled data-action="pause">Pause</button>
            <button type="button" data-runtime disabled data-action="restart">Restart</button>
            <hr>
            <button type="button" data-runtime disabled data-action="stop">Power off</button>
        </div>
    </div>`;
}

function playerStatus(status = 'PC powered off.') {
    return `<p class="player-status" role="status">${status}</p>`;
}

function showMachineGuide(root) {
    const key = 'infinite-pc-machine-guide';
    try {
        if (localStorage.getItem(key)) return;
    } catch {
        // The guide can still open when storage is restricted.
    }

    const guide = document.createElement('dialog');
    guide.className = 'monitor-settings machine-guide';
    guide.setAttribute('aria-labelledby', 'machine-guide-title');
    guide.innerHTML = `<form method="dialog">
        <h2 id="machine-guide-title">Using your virtual PC</h2>
        <div class="machine-guide-steps">
            <section><h3>Monitor settings</h3>
                <img src="/assets/guide-settings.webp" alt="" width="640" height="256">
                <p>Open <strong>Infinite PC → Settings</strong> at the bottom left of the monitor to turn off hard drive sound, curved glass, or scanlines.</p></section>
            <section><h3>My Floppies</h3>
                <img src="/assets/guide-floppies.webp" alt="" width="640" height="256">
                <p>Create a writable floppy for your files. Mount it in <strong>B:</strong>, then use <strong>Save &amp; eject</strong> to keep it for your next visit.</p></section>
            <section><h3>Software library</h3>
                <img src="/assets/guide-library.webp" alt="" width="640" height="256">
                <p>Search for a title and mount its disk. For multi-disk sets, choose <strong>Mount next disk</strong> when the guest asks.</p></section>
        </div>
        <div class="monitor-settings-actions">
            <label class="monitor-check"><input type="checkbox" name="dismissGuide" checked> Do not show again</label>
            <button class="button primary" autofocus>Got it</button>
        </div>
    </form>`;
    root.append(guide);
    guide.addEventListener('close', () => {
        if (guide.querySelector('[name=dismissGuide]').checked) {
            try { localStorage.setItem(key, '1'); } catch { /* Dismiss the current guide even if storage is blocked. */ }
        }
        guide.remove();
    }, { once: true });
    guide.showModal();
}

function signInHint(exhibit, bootingInstalledDisk) {
    if (!bootingInstalledDisk || !exhibit.signIn) return '';
    if (exhibit.family !== 'Windows NT') {
        const text = escape(exhibit.signIn).replace(/`([^`]+)`/g, '<code>$1</code>');
        return `<p class="player-status">${text}</p>`;
    }
    return `<details class="sign-in-card" open>
        <summary>Sign-in help</summary>
        <p>Open <strong>Infinite PC</strong> at the bottom left of the monitor and choose <strong>Send Ctrl+Alt+Del</strong>.</p>
        <p>${escape(exhibit.signIn)}</p>
    </details>`;
}

async function pcemPanel(exhibit, owned, entries, hasSoftware) {
    const runtime = '/runtime/pcem/';
    const eraVersion = 'era-v2';
    const hasLauncher = name => fetch(runtime + name, { method: 'HEAD' })
        .then(response => response.ok).catch(() => false);
    // The Solaris X server needs a core that answers every PS/2 mouse command.
    const mouseLaunchers = exhibit.id === 'solaris-26' ? ['index-mouse-eject-v1.html', 'index-mouse-v2.html'] : [];
    const launchers = [...mouseLaunchers, 'index-eject-v1.html', 'index-cache-v4.html', 'index-fast.html'];
    const available = Promise.all(launchers.map(hasLauncher));
    const eraProfiles = fetch(`${runtime}profiles/${eraVersion}.json`)
        .then(response => response.ok ? response.json() : null).catch(() => null);
    let profiles;
    try {
        const response = await fetch(runtime + 'index.json');
        if (!response.ok) throw new Error();
        profiles = await response.json();
        if (!profiles.includes(exhibit.id)) throw new Error();
    } catch {
        return { html: '<p class="notice">This machine uses PCem. Its firmware and player are available on a prepared private deployment.</p>' };
    }
    const masters = owned.filter(item => item.drive === 'hda' && libraryLink(item));
    const query = new URLSearchParams(location.search);
    const master = masters.find(item => item.sha256 === query.get('disk')) || masters[0];
    const installer = query.get('install') === '1';
    const installerOnly = exhibit.desktopFirst && !installer && !master && owned.some(item => item.drive === 'fda' || item.drive === 'cdrom');
    const boot = installer ? null : master;
    const startupCache = libraryLink({ url: boot?.pcemBootCache });
    const refreshDisks = exhibit.id === 'os2-13' ? owned.filter(item => item.installerSet === 'os2-1302') : [];
    const refresh = refreshDisks.length > 0 && profiles.includes('os2-1302') && (!boot || boot.size === media.blank?.[504]?.size);
    const setupDisks = refresh ? refreshDisks : owned;
    const floppy = !boot && setupDisks.find(item => item.drive === 'fda');
    const installCD = owned.find(item => item.drive === 'cdrom');
    const optical = boot && exhibit.id !== 'chicago-58s' ? (exhibit.id === 'os2-warp3' ? workbench.libraryCD : undefined)
        : installCD;
    const pciNetwork = ['winme', 'os2-warp4'].includes(exhibit.id) && boot?.network === 'dhcp';
    const solarisNetwork = exhibit.id === 'solaris-26' && boot?.network === 'dhcp';
    const profile = refresh ? 'os2-1302' : pciNetwork ? `${exhibit.id}-pci`
        : solarisNetwork ? 'solaris-26-ne2000' : exhibit.id;
    const candidate = (await eraProfiles)?.[profile];
    const era = candidate?.file === `${profile}-${eraVersion}.json` ? candidate : null;
    const profileFile = era?.file ?? `${profile}.json`;
    const params = new URLSearchParams({ system: `${runtime}profiles/${profileFile}` });
    const disk = boot || media.blank?.[refresh ? 504 : exhibit.disk];
    for (const [name, item] of [['disk', disk], ['fd', floppy], ['cd', optical]]) {
        const asset = libraryLink(item);
        if (asset) params.set(name, asset);
    }
    if (exhibit.id === 'os2-13' && !refresh && !libraryLink(boot)) params.set('disk', runtime + 'profiles/at-type-2.img');
    if (startupCache) params.set('disk-cache', startupCache);
    const launcher = launchers[(await available).indexOf(true)] ?? 'index.html';
    const url = `${runtime}${launcher}?${params}`;
    if (!params.has('fd') && !params.has('cd') && !libraryLink(boot)) {
        return { html: `<p class="notice">Add boot media to this exhibit in <a href="${escape(url + '&autostart=0')}">PCem setup</a>.</p>` };
    }
    const diskDrives = [['fda', 'Floppy A:', floppy], ['fdb', 'Floppy B:']];
    if (exhibit.id.startsWith('os2-warp') || owned.some(item => item.drive === 'cdrom')) {
        diskDrives.push(['cdrom', boot && exhibit.id.startsWith('os2-warp') ? 'CD-ROM (D:)' : 'CD-ROM', optical]);
    }
    const floppyEntries = entries.filter(item => ['fda', 'fdb'].includes(item.drive) && libraryLink(item));
    const cdEntries = entries.filter(item => item.drive === 'cdrom' && libraryLink(item));
    const html = `<div class="player-stage">
        ${monitor(exhibit, '<div class="guest-screen pcem-screen"></div>', powerControl(installerOnly), hasSoftware)}
        ${playerStatus(installerOnly ? 'Only installation media is available for this exhibit.' : undefined)}
        ${signInHint(exhibit, Boolean(boot))}
    </div>`;
    const tools = drawer('PCem tools', `<p>
        <button class="button small" type="button" data-runtime disabled data-action="export-pcem">Export session</button></p><div class="media-buttons">
        ${master && installer ? `<a href="${exhibitPath(exhibit)}">Open installed system</a>` : ''}
        ${!installer ? masters.filter(item => item !== master).map(item =>
            `<a href="${exhibitPath(exhibit)}?disk=${encodeURIComponent(item.sha256)}">Open ${escape(item.name)}</a>`).join('') : ''}
        ${master && !installer && owned.some(item => item.drive === 'fda' || item.drive === 'cdrom') ?
            `<a href="${exhibitPath(exhibit)}?install=1" target="_blank" rel="noopener">Boot installer ↗</a>` : ''}
        <a href="${escape(url + '&autostart=0')}" target="_blank" rel="noopener">Open PCem setup ↗</a>
        <a href="${runtime}source.tar.gz">PCem source</a></div>`, { id: 'pcem-tools' });
    const disks = drawer('Disk drives', `
        ${boot && exhibit.id.startsWith('os2-warp') ? '<p>Open <strong>Drives → D:</strong> in OS/2 to browse the mounted CD.</p>' : ''}
        ${!boot && exhibit.id.startsWith('os2-warp') ?
            '<p>When the installer asks for Diskette 1, select it in Floppy A, then click the screen and press Enter.</p>' : ''}
        ${installer ? installerDisks(entries, setupDisks) : ''}
        ${diskDrives.map(([drive, label, initial]) => `<div class="drive" data-pcem-drive="${drive}">
            ${driveFace(drive, label, initial)}
            <div class="drive-actions">
                <label class="sr-only" for="pcem-${drive}">Choose image for ${label}</label>
                <select id="pcem-${drive}" data-runtime disabled>
                    <option value="">Choose a disk image…</option>
                    ${(drive === 'cdrom' ? cdEntries : floppyEntries).map(item =>
                        `<option value="${entries.indexOf(item)}">${escape(item.name)}</option>`).join('')}
                </select>
                ${savedFloppyPicker(drive)}
                <label class="file-label"><span class="sr-only">Open a local image for ${label}</span>
                    <input type="file" accept="${drive === 'cdrom' ? '.iso' : '.img,.ima,.dsk'}" data-runtime disabled></label>
                <button class="button small" type="button" data-eject data-drive-media disabled>Eject</button>
            </div></div>`).join('')}
    `, { id: 'disk-drives' });
    const storage = boot ? drawer('Personal storage', `<p>Changes are saved on guest shutdown. To save manually, first let the guest flush its files.</p>
        <button class="button small" type="button" data-runtime disabled data-action="save-pcem">Save personal disk</button>`) : '';
    const drawers = disks + storage + tools;
    const legacyHardware = refresh ? { machine: 'AMI 486DX2', ram: 32, disk: 504 }
        : exhibit.id === 'winme' && boot ? { machine: 'Pentium 166 · S3 ViRGE', ram: 128, video: 4, disk: boot.size / (1024 * 1024) }
        : exhibit.id === 'chicago-58s' && boot ? { disk: boot.size / (1024 * 1024) } : {};
    const hardware = era ? {
        ...legacyHardware, machine: era.machine, ram: era.ram, video: era.video,
    } : legacyHardware;
    return { html, drawers, pciNetwork, network: boot?.network, drives: diskDrives.map(([drive]) => drive), url, hardware, diskPath: boot?.url, installed: Boolean(boot), os2: exhibit.family === 'OS/2', initial: { fda: floppy?.name, cdrom: optical?.name } };
}

async function player(exhibit) {
    const isCustom = exhibit === custom;
    const dosTools = workbench.dosLibraryCDs?.[exhibit.id];
    const libraryCD = dosTools || workbench.libraryCD;
    const suggested = softwareFor(exhibit, titles, exhibitNetwork(exhibit));
    const owned = media[exhibit.id] || [];
    const desktopFirst = Boolean(exhibit.desktopFirst);
    const installer = desktopFirst && new URLSearchParams(location.search).get('install') === '1';
    const cleanBoot = exhibit.id === 'win95' && !installer && new URLSearchParams(location.search).get('clean') === '1';
    const savedHD = !cleanBoot && workbench.savedHD && (isCustom || exhibit.year >= 1990 && exhibit.disk >= 64);
    const installed = isInstalled(exhibit);
    if (['chicago-58s', 'winme'].includes(exhibit.id) && installed && !installer) exhibit = { ...exhibit, engine: 'pcem' };
    const canBoot = exhibit.engine === 'v86';
    const chicagoSetup = installer && exhibit.id === 'chicago-58s';
    const installerBase = chicagoSetup ? media['msdos-622']?.find(item => item.drive === 'hda' && item.dosDevices)
        : installer && exhibit.id === 'geos' ? media['msdos-330']?.find(item => item.drive === 'hda') : undefined;
    const systemDisks = owned.filter(item => item.drive === 'hda' && libraryLink(item));
    const dosCDDrive = systemDisks[0]?.dosDevices ? 'E:' : '';
    const hasInstaller = owned.some(item => ['fda', 'cdrom'].includes(item.drive));
    const installerOnly = desktopFirst && !installer && !installed && hasInstaller;
    const libraryEntries = library.filter(item => isCustom || suggested.some(software => software.source === item.software));
    const entries = [...owned.filter(item => !libraryEntries.some(media => media.url === item.url)), ...libraryEntries];
    const [label, kind] = state(exhibit);
    const alternate = exhibit.engine === 'pcem' ? await pcemPanel(exhibit, owned, entries, Boolean(suggested.length))
        : { html: '<p class="notice">This exhibit needs a different emulator. Its history and software selection are available below.</p>' };
    const screen = canBoot ? `<div class="player-stage">
        ${monitor(exhibit, `<div class="guest-screen" tabindex="0" aria-label="Virtual PC screen">
            <div style="white-space:pre;font:14px monospace;line-height:14px"></div><canvas hidden></canvas>
        </div>`, powerControl(installerOnly), Boolean(suggested.length), cleanBoot)}
        ${playerStatus(cleanBoot ? 'Temporary clean copy. Changes to C: can be exported but are not kept when you leave.'
            : installerOnly ? 'Only installation media is available for this exhibit.'
            : chicagoSetup && installerBase ? 'Power on, switch to E:, and run DOSSETUP.'
                : installerBase ? 'Power on and run A:\\INSTALL from the DOS prompt.' : undefined)}
        ${signInHint(exhibit, installed && !installer)}
    </div>` : alternate.html;
    const diskDrives = canBoot ? drawer('Disk drives', `${installer ? installerDisks(entries, owned) : ''}${drives(dosCDDrive)}
        ${libraryCD ? `<h3>${escape(libraryCD.name)}</h3><button class="button small" data-runtime disabled data-action="library">Mount Library CD</button>` : ''}
        ${entries.some(item => item.drive !== 'hda') ? `<h3>Available images</h3><div class="media-buttons">${entries.map((item, index) => item.drive === 'hda' ? '' :
            `<button class="button small" type="button" data-runtime disabled data-action="mount" data-index="${index}">${escape(item.name)}</button>`).join('')}</div>` : ''}`, { id: 'disk-drives' }) : '';
    const bootOptions = canBoot ? drawer('Boot options', `<form id="boot-options">
        <fieldset><legend class="sr-only">Boot configuration</legend>
        ${savedHD ? '<label class="check-label"><input type="checkbox" name="savedHD"> Attach Saved HD</label>' : ''}
        ${!installer && systemDisks.length > 1 ? `<label>System disk <select name="systemDisk">${systemDisks.map(item =>
            `<option value="${escape(item.sha256)}">${escape(item.name)}</option>`).join('')}</select></label>` : ''}
        ${isCustom ? `<label>RAM <select name="ram">${[8,16,32,64,128,256,512].map(value => `<option value="${value}" ${value === 64 ? 'selected' : ''}>${value} MiB</option>`).join('')}</select></label>
        <label>Blank disk <select name="disk"><option value="0">None</option>${[64,128,256,512,1024,2048,4096].map(value => `<option value="${value}" ${value === 128 ? 'selected' : ''}>${value} MiB</option>`).join('')}</select></label>` : ''}
        <label>Hard disk image <input type="file" name="hda" accept=".img,.raw"></label>
        <label>Boot floppy <input type="file" name="fda" accept=".img,.ima,.dsk"></label>
        <label>Boot CD <input type="file" name="cdrom" accept=".iso"></label>
        <label>Try booting from <select name="boot">${[['auto','Automatic'],['fda','Floppy first'],['cdrom','CD first'],['hda','Hard disk first']].map(([id, title]) => `<option value="${id}">${title}</option>`).join('')}</select></label>
        ${desktopFirst && hasInstaller ? (installer ? `<p><a href="${exhibitPath(exhibit)}">Return to the exhibit</a></p>`
            : '<p><a href="?install=1" target="_blank" rel="noopener">Open installer in a new tab ↗</a></p>') : ''}
        ${installerOnly ? '<button type="submit" class="button">Boot from my image</button>' : ''}
        </fieldset></form>`, { id: 'boot-settings', open: isCustom || !owned.length }) : '';
    const storage = canBoot ? drawer('Personal storage', `<p>Shut down the guest cleanly before saving or exporting its disk.</p>
        ${exhibit.id === 'win95' && !cleanBoot ? '<p>If Windows runs ScanDisk, let it finish, then choose <strong>Start → Shut Down</strong> inside Windows. Refreshing the media cache keeps your personal C: disk.</p>' : ''}
        <div class="media-buttons"><button class="button small" data-runtime disabled data-action="save">Save personal disk</button>
        <button class="button small" data-runtime disabled data-action="export-hd">Export hard disk</button>
        <button class="button small" data-runtime disabled data-action="reset">Discard saved disk</button></div>
        ${savedHD ? '<h3>Saved HD</h3><p>Use the same 128 MiB FAT16 disk across compatible exhibits. <span data-saved-status>Attach it before power on.</span></p><div class="media-buttons"><button class="button small" data-runtime data-saved-hd disabled data-action="save-shared">Save shared disk</button><button class="button small" data-runtime data-saved-hd disabled data-action="export-shared">Export Saved HD</button></div>' : ''}
        <h3>Transfer files on B:</h3><p>Use a 1.44 MB FAT floppy to move files between the browser and the guest. Names use DOS 8.3 format.</p>
        <label>Add files to a new floppy <input type="file" multiple data-transfer data-runtime disabled></label>
        <p><button class="button small" data-runtime disabled data-action="files">List files on B:</button></p><div class="transfer-files media-buttons"></div>`) : '';
    const { attachExplodedView, explodedView } = await import('./exploded-view.js');
    const about = drawer('Machine details', `${isCustom ? '' : `<span class="status ${kind}">${label}</span>`}
        <p>${escape(exhibit.description || 'Configure an x86 PC and boot it from your own media.')}</p>
        ${profile({ ...exhibit, ...alternate.hardware })}
        ${isCustom ? '' : explodedView(exhibit.id, furnish(exhibit).look.computer)}
        ${chicagoSetup && installerBase ? '<p>At the DOS prompt, enter <code>E:</code> and then <code>DOSSETUP</code>. If Setup asks for <code>_MSNET.INF</code>, select <strong>Skip</strong> and continue without a network adapter.</p>' : ''}
        ${dosCDDrive && libraryCD ? `<p>The prepared DOS disk loads a PS/2 mouse driver. The Library CD starts in ${dosCDDrive} when using the default disk configuration.</p>` : ''}
        ${exhibit.source || exhibit.url ? `<a href="${escape(archiveSource(exhibit))}" target="_blank" rel="noreferrer">Operating system media information ↗</a>` : ''}`);
    const pcemNetwork = Boolean(alternate.url) && (alternate.network || ['os2-13', 'os2-warp3', 'os2-warp4', 'winme'].includes(exhibit.id));
    const defaultNetwork = canBoot ? !installer && systemDisks[0]?.network : alternate.network;
    const adapter = pcemNetwork && !alternate.pciNetwork ? 'NE2000 (I/O 300h, IRQ 10)'
        : 'Realtek RTL8029 (NE2000-compatible PCI)';
    const network = canBoot || pcemNetwork ? drawer('Network', `
        <p>The ${adapter} connects guests open on this site in the same browser profile.</p>
        <p data-frogfind-info>This LAN has no public internet gateway.</p>
        <div data-frogfind-help hidden>
            <p>In the guest browser, open <code>http://frogfind.com/</code>. The bridge handles FrogFind search and reader pages. Other websites stay outside the guest LAN.</p>
            <p>If <code>frogfind.com</code> does not resolve, try <code>http://192.168.77.1/</code> or renew the guest’s DHCP lease. With a manually configured address, set DNS to <code>192.168.77.1</code>.</p>
        </div>
        ${defaultNetwork === 'mtcp' ? '<p>The default disk loads the packet driver and obtains an address at startup. Use <code>TYPE C:\\NET\\MTCP.CFG</code> to see the address and <code>PING</code>, <code>FTP</code>, or <code>TELNET</code> to reach another guest.</p>'
        : defaultNetwork === 'dhcp' ? '<p>The default disk has the Ethernet driver installed and is set to get an address automatically.</p>'
        : '<p>Use automatic addressing in guests with an Ethernet driver and DHCP client installed. Older guests may need the adapter driver and TCP/IP added first.</p>'}
        ${exhibit.id === 'win95' ? '<p>In Windows 95, open <strong>Start → Run</strong>, enter <code>winipcfg</code>, and select the Ethernet adapter. An address in <code>192.168.77.x</code> means it is connected to the browser LAN.</p>' : ''}
        <p>For manual setup, choose a unique address from <code>192.168.77.10</code> to <code>192.168.77.99</code> with subnet mask <code>255.255.255.0</code>. Leave the gateway and DNS blank.</p>`, { id: 'network' }) : '';
    const shelf = softwareShelf(suggested, entries, canBoot ? ['fda', 'fdb', 'cdrom'] : alternate.drives || []);
    // A PC that starts from a floppy keeps it in A:.
    const startsFromFloppy = !exhibit.disk || (!installed && owned.some(item => item.drive === 'fda'));
    const defaultFloppy = startsFromFloppy ? 'fdb' : 'fda';
    const programs = suggested.length ? drawer('Software library',
        `<div class="shelf-tools">
            <label class="drawer-search"><span class="sr-only">Search software</span>
                <input type="search" placeholder="Search software…" autocomplete="off" aria-controls="drawer-software-results">
            </label>
            ${mediaFilterMarkup()}
            ${categoryFilterMarkup(suggested)}
        </div>
        ${carouselMarkup(shelf.map((title, index) => softwareCard(title.item, index, { ...title, exhibit, entries, defaultFloppy })).join(''),
            { id: 'drawer-software-results', label: 'Software' })}
        <p aria-live="polite" data-software-empty></p>
        ${exhibit.family === 'DOS' && !exhibit.disk ? '<p>Mount program disks in <strong>B:</strong> and type <code>B:</code> at the DOS prompt. Keep the DOS disk in A:.</p>'
            : '<p>Mount the first disk and run the installer inside the guest. When asked for another disk, use <strong>Mount next disk</strong> or choose the requested disk by name.</p>'}
        ${exhibit.id === 'pcdos-100' ? '<p>For Lotus 1-2-3 and its 320 KB disks, open <a href="/1983/pcdos-200#software">IBM PC DOS 2.00</a>.</p>' : ''}
        ${canBoot || alternate.installed ? '<p>Keep your installation by saving the personal disk under <strong>Personal storage</strong>.</p>' : ''}
        `,
        { id: 'software', open: location.hash === '#software' }) : '';
    const showMonitor = canBoot || alternate.url;
    const myFloppies = showMonitor ? drawer('My Floppies', floppyDrawer(exhibit), { id: 'my-floppies' }) : '';
    app.innerHTML = `<main id="main" class="exhibit-page">
        <h1 class="sr-only">${escape(exhibit.name)}</h1>
        <section id="player">
            <a class="leave-pc" href="/"><span aria-hidden="true">←</span> Leave PC</a>
            ${screen}
            <p class="mount-notice" aria-hidden="true" data-mount-notice hidden></p>
            <div class="player-drawers" role="group" aria-label="Workbench drawers">${diskDrives}${programs}${myFloppies}${storage}${bootOptions}${alternate.drawers || ''}${about}${network}</div>
        </section></main>`;
    const root = document.querySelector('#player');
    attachDrawerDock(root);
    attachPowerSwitch(root);
    attachExplodedView(root, exhibit.id);
    const softwareDrawer = root.querySelector('#software');
    if (softwareDrawer) attachSoftwareShelf(softwareDrawer, shelf);
    const linked = showMonitor && !installer && !installerOnly && linkedSoftware(location.search);
    const linkedMount = linked ? showLinkedSoftware(root, shelf, linked) : undefined;
    function showSoftware() {
        if (location.hash !== '#software' || !softwareDrawer) return;
        softwareDrawer.open = true;
        softwareDrawer.querySelector('summary').focus({ preventScroll: true });
    }
    showSoftware();
    addEventListener('hashchange', showSoftware);
    if (showMonitor) showMachineGuide(root);
    if (network) serveBrowserLan().then(available => {
        if (available) root.querySelector('[data-frogfind-help]').hidden = false;
    });
    try {
        if (alternate.url) {
            const { attachPCem } = await import('./pcem-player.js');
            attachPCem(root, exhibit, alternate, entries, linkedMount);
        } else if (canBoot) {
            const { attachPlayer } = await import('./player.js');
            attachPlayer(root, exhibit, entries, media.blank || {}, workbench, { installer, installerBase, libraryCD, cleanBoot, linkedMount });
        }
    } catch {
        root.querySelector('.player-status').textContent = 'The emulator could not be loaded.';
    }
}

function libraryCard(item) {
    const images = library.filter(entry => entry.software === item.source && libraryLink(entry));
    const exhibits = catalog.filter(exhibit => softwareFor(exhibit, [item], exhibitNetwork(exhibit)).length && state(exhibit)[1] === 'ready');
    const format = images.length ? mediaFormat(images[item.preferredDisk] || images[0]) : 'pending';
    return `<details class="software-card media-card" name="software-media">
        <summary class="media-tab">${boxFace(item, format, images.length && exhibitForSoftware(item, exhibits, isInstalled))}</summary>
        <div class="media-controls">
            <span class="card-year">${escape(softwareLabel(item))} / ${escape(item.families.join(', '))}</span>
            <p>${escape(item.note)}</p>${recreatedNote(item)}
            ${images.length && exhibits.length ? `<div class="library-exhibits">${exhibits.slice(0, 3).map(exhibit =>
                `<a class="button small" href="${exhibitPath(exhibit)}#software">${escape(exhibit.name)} →</a>`).join('')}</div>` : ''}
            ${images.length ? `<div class="disk-images"><strong>${images.length} disk ${images.length === 1 ? 'image' : 'images'}</strong><ul>${images.map(entry => `<li>
                <a href="${escape(libraryLink(entry))}" rel="nofollow" download>${escape(entry.name)}</a></li>`).join('')}</ul></div>`
                : '<span class="status byo">Media pending</span>'}
            <a href="${escape(archiveSource(item))}" target="_blank" rel="noreferrer">Release information ↗</a>
        </div>
    </details>`;
}

function softwarePage() {
    const families = [...new Set(titles.flatMap(item => item.families))].sort();
    layout(`<div class="page-top"><h1>Software library</h1>
        <p>Find software by title or operating system. Download local disk images or open a compatible PC to mount them.</p></div>
        <section aria-label="Browse software">
            <div class="toolbar library-toolbar">
                ${categoryFilterMarkup(titles)}
                <label class="search"><span class="sr-only">Search software</span><input type="search" placeholder="Search software…"></label>
                ${mediaFilterMarkup()}
                <label>Operating system <select id="software-family"><option value="">All systems</option>${families.map(name =>
                    `<option>${escape(name)}</option>`).join('')}</select></label>
                <label>Released <select id="software-era">
                    <option value="">Any year</option><option value="1980">1980s</option>
                    <option value="1990">1990–1994</option><option value="1995">1995–1999</option>
                    <option value="2000">2000 onward</option>
                </select></label>
                <label><input type="checkbox"> Local media only</label>
                <span id="software-count" aria-live="polite"></span>
            </div>
            ${carouselMarkup('', { id: 'software-results', label: 'Software' })}
            <p class="notice" id="software-empty" hidden>No software matches your filters.</p>
            <p class="shelf-hint">Scroll the wheel over the shelf, or use the arrow keys, <kbd>Page Up</kbd>, <kbd>Page Down</kbd>, <kbd>Home</kbd>, and <kbd>End</kbd>.</p>
        </section>`, 'Software');
    const toolbar = document.querySelector('.library-toolbar');
    const results = document.querySelector('#software-results');
    const count = document.querySelector('#software-count');
    const search = toolbar.querySelector('input[type=search]');
    const family = toolbar.querySelector('#software-family');
    const era = toolbar.querySelector('#software-era');
    const local = toolbar.querySelector('input[type=checkbox]');
    const empty = document.querySelector('#software-empty');
    const staged = Map.groupBy(library, entry => entry.software);
    const shelf = titles.map(item => ({ item, kinds: mediaKinds(staged.get(item.source) || [], item.kind), category: softwareCategory(item) }))
        .sort((a, b) => releaseYear(a.item) - releaseYear(b.item) || a.item.name.localeCompare(b.item.name));
    const carousel = attachCarousel(document.querySelector('[data-carousel]'), window);
    const filters = attachShelfFilters(toolbar, filter);
    function filter() {
        const query = search.value.trim().toLowerCase();
        const from = Number(era.value);
        const until = { 0: Infinity, 1980: 1989, 1990: 1994, 1995: 1999, 2000: Infinity }[from];
        const matches = filters.select(shelf.filter(({ item }) => (!local.checked || staged.has(item.source))
            && (!family.value || item.families.includes(family.value))
            && releaseYear(item) >= from && releaseYear(item) <= until
            && softwareSearchText(item).includes(query)));
        count.textContent = `${matches.length} ${matches.length === 1 ? 'title' : 'titles'}`;
        results.innerHTML = matches.map(({ item }) => libraryCard(item)).join('');
        empty.hidden = matches.length > 0;
        carousel.reset();
    }
    toolbar.addEventListener('input', filter);
    filter();
}

function about() {
    layout(`<div class="page-top"><h1>About Infinite PC</h1><p>A browsable timeline of the operating systems and applications that shaped the IBM-compatible PC.</p></div>
        <section class="panel about"><h2>How it works</h2>
        <p>The player runs <a href="https://copy.sh/v86/">v86</a> in your browser using its own x86 hardware, BIOS, and VGA adapter. Selected exhibits can use <a href="https://github.com/va3jfl/PCem-WebAssembly">PCem</a> for specific period hardware on a prepared private deployment.</p>
        <p>Guest disk changes stay in the browser. Save a personal disk to return to it on this browser and site, or export it as a raw image. Floppies and CDs can be changed while the guest is running.</p>
        <p>Infinite PC takes inspiration from <a href="https://infinitemac.org/">Infinite Mac</a>.</p></section>`, 'About');
}

// The room is decoration, so the player works the same when it cannot be drawn.
function room(exhibit) {
    import('./timeline/backdrop.js').then(({ attachBackdrop }) => attachBackdrop(document.querySelector('#player'), exhibit)).catch(() => {});
}

const path = location.pathname.replace(/\/$/, '') || '/';
// Links shared before a release year was corrected.
const formerPaths = { '/1991/os2-13': 'os2-13', '/1992/geos': 'geos', '/1994/chicago-58s': 'chicago-58s' };
const exhibit = catalog.find(item => exhibitPath(item) === path || formerPaths[path] === item.id);
document.title = pageTitle(exhibit ? exhibitPath(exhibit) : path);
if (path === '/' || path === '/catalog') {
    const ids = await previewIndex;
    const previews = new Set(Array.isArray(ids) ? ids : []);
    if (path === '/') await timeline(previews);
    else home(previews);
}
else if (path === '/run') {
    await player(custom);
    room({ ...custom, year: 1995 });
}
else if (path === '/library') softwarePage();
else if (path === '/about') about();
else if (exhibit) {
    rememberExhibit(exhibit.id);
    await player(exhibit);
    room(exhibit);
}
else layout('<div class="page-top"><h1>Exhibit not found</h1><a href="/catalog">← Return to the catalog</a></div>');
