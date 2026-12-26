const NAVIGATION_KEYS = ['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'];

export function carouselTarget(key, { current, count, page }) {
    const last = count - 1;
    if (last < 0) return -1;
    const target = {
        ArrowLeft: current - 1, ArrowRight: current + 1,
        PageUp: current - page, PageDown: current + page,
        Home: 0, End: last,
    }[key];
    return target === undefined ? -1 : Math.max(0, Math.min(last, target));
}

export function carouselMarkup(cards, { id, label }) {
    return `<div class="shelf" data-carousel>
        <button class="shelf-nav" type="button" data-shelf-step="PageUp" aria-label="Previous titles">‹</button>
        <div class="shelf-track" id="${id}" role="group" aria-label="${label}" tabindex="-1">${cards}</div>
        <button class="shelf-nav" type="button" data-shelf-step="PageDown" aria-label="More titles">›</button>
    </div>`;
}

// The wheel, arrow buttons, and navigation keys move a row of media cards.
// `keyScope` is the element whose key presses steer the row.
export function attachCarousel(shelf, keyScope) {
    const track = shelf.querySelector('.shelf-track');
    const buttons = [...shelf.querySelectorAll('[data-shelf-step]')];
    const visibleCards = () => [...track.children].filter(card => !card.hidden && card.matches('.media-card'));
    const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

    function refresh() {
        const end = track.scrollWidth - track.clientWidth;
        for (const button of buttons) {
            button.hidden = end <= 1;
            button.disabled = button.dataset.shelfStep === 'PageUp' ? track.scrollLeft <= 1 : track.scrollLeft >= end - 1;
        }
    }

    function firstInView(cards) {
        const left = track.getBoundingClientRect().left;
        return Math.max(0, cards.findIndex(card => card.getBoundingClientRect().right > left + 40));
    }

    function show(card, inline = 'nearest') {
        // Home and End can cross the whole library, which takes too long to animate.
        const distance = Math.abs(card.getBoundingClientRect().left - track.getBoundingClientRect().left);
        const behavior = distance > track.clientWidth * 3 ? 'instant' : motion();
        card.scrollIntoView({ behavior, block: 'nearest', inline });
    }

    function move(key, focus) {
        const cards = visibleCards();
        const focused = cards.findIndex(card => card.contains(document.activeElement));
        const closed = cards.find(card => !card.open);
        const pitch = (closed || cards[0])?.offsetWidth || track.clientWidth;
        const target = cards[carouselTarget(key, {
            current: focused < 0 ? firstInView(cards) : focused,
            count: cards.length,
            page: Math.max(1, Math.floor(track.clientWidth / pitch) - 1),
        })];
        if (!target) return;
        if (focus) target.querySelector('summary').focus({ preventScroll: true });
        show(target, key.startsWith('Page') ? 'start' : 'nearest');
    }

    for (const button of buttons) button.addEventListener('click', () => move(button.dataset.shelfStep, false));

    track.addEventListener('wheel', event => {
        if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        const end = track.scrollWidth - track.clientWidth;
        const canMove = event.deltaY > 0 ? track.scrollLeft < end - 1 : track.scrollLeft > 1;
        if (!canMove) return;
        event.preventDefault();
        const pixels = [1, 40, track.clientWidth][event.deltaMode];
        track.scrollLeft += event.deltaY * pixels;
    }, { passive: false });

    keyScope.addEventListener('keydown', event => {
        if (!NAVIGATION_KEYS.includes(event.key) || event.defaultPrevented) return;
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
        const field = event.target.closest?.('input:not([type=checkbox]), select, textarea');
        const paging = event.key.startsWith('Page');
        // A search box needs its own arrows, Home and End. Paging leaves the cursor there.
        if (field && !(paging && field.type === 'search')) return;
        event.preventDefault();
        move(event.key, !field);
    });

    // An opened card grows sideways, which can push its controls out of view.
    track.addEventListener('toggle', event => {
        if (event.target.matches('.media-card[open]')) show(event.target);
        refresh();
    }, { capture: true });
    track.addEventListener('scroll', refresh, { passive: true });
    new ResizeObserver(refresh).observe(track);

    return {
        // After filtering, start again from the first match.
        reset() {
            track.scrollLeft = 0;
            refresh();
        },
    };
}
