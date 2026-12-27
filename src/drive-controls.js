import { updateMediaSleeve } from './media-drawer.js';

const removableDrives = ['fda', 'fdb', 'cdrom'];
const isFloppy = drive => drive === 'fda' || drive === 'fdb';

export function softwareMountSelection({
    entries, options, advance, selectedIndex, previousIndex, previousDrive, floppyDrive,
}) {
    const index = advance ? Number(previousIndex) + 1 : selectedIndex;
    const entry = entries[Number(options[index]?.value)];
    if (!entry) return;
    const requested = advance ? previousDrive : floppyDrive;
    const drive = entry.drive === 'cdrom' ? 'cdrom' : requested === 'fdb' ? 'fdb' : 'fda';
    return { index, entry, drive };
}

export function checkpointMedia(checkpoint, entries) {
    return removableDrives.map((drive, index) => {
        const name = checkpoint.names?.[index];
        if (!name || name === 'Empty') return { drive };
        const url = checkpoint.mediaUrls?.[drive];
        if (checkpoint.mediaUrls && !url) return { drive, name };
        const candidates = entries.filter(entry =>
            (drive === 'cdrom' ? entry.drive === drive : isFloppy(entry.drive))
            && (url ? entry.url === url : entry.name === name));
        // Older checkpoints stored display names. An ambiguous name can still be shown in its bay.
        return { drive, name, entry: candidates.length === 1 ? candidates[0] : undefined };
    });
}

// Catalog disks that a shared link may take out of a drive without asking. The site put them there itself, but
// a floppy in a resumed session can hold changes.
export const linkedMountOptions = { fresh: { replaceable: removableDrives }, resumed: { replaceable: ['cdrom'] } };

export function mountDecision(current, { entry, nextFrom, replaceable = [] } = {}) {
    if (!current) return 'insert';
    if (entry && current.entry === entry) return 'already-mounted';
    if (entry && nextFrom && current.entry === nextFrom) return 'insert';
    if (current.entry && replaceable.includes(current.entry.drive)) return 'insert';
    return 'confirm';
}

export function attachDriveControls(root, entries, mediaMovement) {
    const mounted = new Map();

    function approveMount(drive, name, options) {
        const current = mounted.get(drive);
        const decision = mountDecision(current, options);
        if (decision !== 'confirm') return decision;
        return window.confirm(`Eject “${current.name}” from ${current.destination} and mount “${name}”?`)
            ? 'insert' : 'cancel';
    }

    function show(drive, { name, entry, running = true, movement = false } = {}) {
        const label = root.querySelector(`[data-mounted="${drive}"]`);
        if (!label) return;
        const notice = root.querySelector('[data-mount-notice]');
        if (notice?.dataset.drive === drive) notice.hidden = true;
        label.textContent = name || 'Empty';
        const bay = label.closest('.drive');
        const art = bay.querySelector('[data-drive-art]');
        if (art) art.dataset.loaded = Boolean(name);
        const ejected = mounted.has(drive);
        if (name) mounted.set(drive, {
            name, entry, destination: bay.querySelector('[data-drive-label]').textContent,
        });
        else mounted.delete(drive);
        for (const button of bay.querySelectorAll('[data-drive-media]')) {
            button.disabled = !running || !name;
        }
        renderSoftwareMounts();
        if (movement) mediaMovement?.(drive, { ejected, inserted: Boolean(name) });
    }

    function renderSoftwareMounts() {
        for (const card of root.querySelectorAll('.software-mount')) {
            const status = card.querySelector('[aria-live]');
            const offered = new Set([...card.querySelector('[data-software-image]').options]
                .map(option => entries[Number(option.value)]));
            const matches = [...mounted].filter(([, disk]) => disk.entry && offered.has(disk.entry));
            updateMediaSleeve(card, matches.map(([, disk]) => ({
                index: String(entries.indexOf(disk.entry)), destination: disk.destination,
            })));
            if (matches.length) {
                const locations = matches.map(([, disk]) => `${disk.name} in ${disk.destination}`);
                const text = `Mounted ${locations.join(', ')}`;
                if (status.textContent !== text) status.textContent = text;
                status.dataset.mountState = 'mounted';
            } else if (status.dataset.mountState === 'mounted') {
                delete status.dataset.mountState;
                status.textContent = '';
            }
            const open = card.querySelector('[data-open-drive]');
            if (open) {
                open.hidden = !matches.length;
                open.dataset.openDrive = matches[0]?.[0] || '';
            }
        }
    }

    root.addEventListener('change', event => {
        if (event.target.matches('[data-software-image]')) renderSoftwareMounts();
    });

    return {
        approveMount,
        show,
        mounted: drive => mounted.get(drive),
        snapshot() {
            return {
                names: removableDrives.map(drive => mounted.get(drive)?.name || 'Empty'),
                mediaUrls: Object.fromEntries([...mounted]
                    .filter(([, disk]) => disk.entry?.url)
                    .map(([drive, disk]) => [drive, disk.entry.url])),
            };
        },
        restore(checkpoint) {
            for (const { drive, name, entry } of checkpointMedia(checkpoint, entries)) {
                show(drive, { name, entry });
            }
        },
    };
}

export async function mountSoftwareDisk(button, entries, mount, options) {
    const controls = button.closest('.software-mount');
    const disks = controls.querySelector('[data-software-image]');
    const floppy = controls.querySelector('[data-software-drive]');
    const next = controls.querySelector('[data-action=mount-software-next]');
    const status = controls.querySelector('[aria-live]');
    const advance = button === next;
    const selection = softwareMountSelection({
        entries, options: disks.options, advance, selectedIndex: disks.selectedIndex,
        previousIndex: controls.dataset.mountedIndex, previousDrive: controls.dataset.mountedDrive,
        floppyDrive: floppy?.value,
    });
    if (!selection) return;
    const { index, entry, drive } = selection;
    const nextFrom = advance && drive === controls.dataset.mountedDrive
        ? entries[Number(disks.options[Number(controls.dataset.mountedIndex)]?.value)]
        : undefined;
    try {
        const result = await mount(drive, entry, {
            ...options,
            nextFrom,
            onInsert() {
                status.dataset.mountState = 'loading';
                status.textContent = `Mounting ${entry.name}…`;
            },
        });
        if (result === 'cancel') return;
        disks.selectedIndex = index;
        controls.dataset.mountedIndex = index;
        controls.dataset.mountedDrive = drive;
        if (next) next.hidden = index + 1 === disks.length;
        if (drive !== 'cdrom' && floppy) floppy.value = drive;
        disks.dispatchEvent(new Event('change', { bubbles: true }));
        const bay = controls.closest('#player').querySelector(`[data-mounted="${drive}"]`)?.closest('.drive');
        const destination = bay?.querySelector('[data-drive-label]').textContent;
        if (destination && result !== 'already-mounted') controls.dispatchEvent(new CustomEvent('software-mounted', {
            bubbles: true,
            detail: { drive, text: `Mounted in ${destination} · ${entry.name}` },
        }));
    } catch (error) {
        status.dataset.mountState = 'error';
        status.textContent = error.message;
        throw error;
    }
}
