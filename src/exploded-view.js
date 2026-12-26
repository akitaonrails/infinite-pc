import { escapeHtml } from './escape-html.js';
import { machineParts } from './machine-parts.js';
import places from './machine-parts.json';
import './exploded-view.css';

const percent = value => `${(value * 100).toFixed(2)}%`;

function figure(id, computer, parts, sizes) {
    const lines = parts.map(({ point, label }, i) =>
        `<line data-line="${i}" x1="${percent(point[0])}" y1="${percent(point[1])}" x2="${percent(label[0])}" y2="${percent(label[1])}" />`).join('');
    const markers = parts.map(({ name, label }, i) =>
        `<button type="button" class="part-marker" data-part="${i}" aria-pressed="false" aria-label="${i + 1}. ${escapeHtml(name)}" title="${escapeHtml(name)}"
            style="left:${percent(label[0])};top:${percent(label[1])}">${i + 1}</button>`).join('');
    return `<div class="exploded-picture">
        <img src="/assets/inside/${id}-1200.webp" srcset="/assets/inside/${id}-1200.webp 1200w, /assets/inside/${id}-2400.webp 2400w" sizes="${sizes}"
            width="1200" height="900" loading="lazy" decoding="async" alt="Exploded view of the ${escapeHtml(computer)} with its cover lifted and its parts pulled apart">
        <svg aria-hidden="true">${lines}</svg>${markers}</div>`;
}

export function explodedView(id, computer) {
    const machine = machineParts(id, places);
    if (!machine) return '';
    const { intro, parts } = machine;
    const list = parts.map(({ name }, i) =>
        `<li><button type="button" data-part="${i}" aria-pressed="false"><b>${i + 1}</b>${escapeHtml(name)}</button></li>`).join('');
    return `<section class="exploded" aria-label="Inside the ${escapeHtml(computer)}">
        <h3>Inside the ${escapeHtml(computer)}</h3>
        <p>${escapeHtml(intro)}</p>
        <div class="exploded-figure">${figure(id, computer, parts, '(max-width: 760px) 100vw, 700px')}
            <button type="button" class="button small" data-exploded-zoom>Enlarge picture</button></div>
        <p class="part-text" aria-live="polite">Choose a number to see what the part does.</p>
        <ol class="part-list">${list}</ol>
        <p class="exploded-note">A simplified illustration. The parts belong to this kind of computer and its time, but their placement and markings are representative.</p>
        <dialog class="monitor-settings exploded-dialog" aria-label="Inside the ${escapeHtml(computer)}">
            <header><h2>Inside the ${escapeHtml(computer)}</h2><button type="button" class="button small" data-exploded-close>Close</button></header>
            <div class="exploded-scroll">${figure(id, computer, parts, '(max-width: 760px) 900px, 1500px')}</div>
            <p class="part-text" aria-live="polite">Choose a number to see what the part does.</p>
        </dialog>
    </section>`;
}

export function attachExplodedView(root, id) {
    const section = root.querySelector('.exploded');
    if (!section) return;
    const { parts } = machineParts(id, places);
    const dialog = section.querySelector('dialog');

    section.addEventListener('click', event => {
        const chosen = event.target.closest('[data-part]');
        if (!chosen) return;
        const { name, text } = parts[chosen.dataset.part];
        for (const button of section.querySelectorAll('[data-part]')) {
            button.setAttribute('aria-pressed', String(button.dataset.part === chosen.dataset.part));
        }
        for (const line of section.querySelectorAll('[data-line]')) {
            line.classList.toggle('is-chosen', line.dataset.line === chosen.dataset.part);
        }
        for (const caption of section.querySelectorAll('.part-text')) {
            caption.innerHTML = `<strong>${escapeHtml(name)}</strong> ${escapeHtml(text)}`;
        }
    });
    section.querySelector('[data-exploded-zoom]').addEventListener('click', () => {
        dialog.showModal();
        // On a small screen the picture is wider than the dialog, so start at its middle.
        const view = dialog.querySelector('.exploded-scroll');
        view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
    });
    section.querySelector('[data-exploded-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
}
