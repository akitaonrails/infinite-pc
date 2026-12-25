// Safari refuses more than 100 address updates in 30 seconds.
const SETTLE_MS = 400;

// The address names the desk in view, so a copied link opens on the same machine.
// It stays plain while it shows the default desk.
export function createDeskAddress(defaultId, { location, history } = window) {
    let waitingId;
    let timer;

    const isNamed = id => location.hash ? location.hash === `#${id}` : id === defaultId;

    function name(id) {
        clearTimeout(timer);
        waitingId = undefined;
        if (!isNamed(id)) history.replaceState(history.state, '', `#${id}`);
    }

    return {
        name,
        // Call on every frame, without an id while the desks are moving.
        follow(id) {
            if (id === waitingId) return;
            clearTimeout(timer);
            waitingId = undefined;
            if (!id || isNamed(id)) return;
            waitingId = id;
            timer = setTimeout(() => name(id), SETTLE_MS);
        },
    };
}
