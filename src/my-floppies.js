import { transferFloppy } from './floppy.js';
import { mediaBinMarkup, mediaBins, mediaFace, mediaFormat, showMediaSleeve } from './media-drawer.js';
import { download, floppyStore } from './storage.js';

const formats = [160, 360, 720, 1200, 1440];
const formatLabel = size => ({ 1200: '1.2 MB', 1440: '1.44 MB' })[size] || `${size} KB`;
const earlyPC = ['pcdos-100', 'pcdos-200', 'msdos-4-beta'];

function supportedFormats(exhibit) {
    if (exhibit.id === 'pcdos-100') return [160];
    if (earlyPC.includes(exhibit.id)) return [360, 160];
    if (exhibit.id === 'msdos-330') return [360, 720, 1440, 1200, 160];
    if (exhibit.id === 'os2-debugger') return [360, 1200, 160];
    if (['os2-13', 'os2-warp3'].includes(exhibit.id)) return [1440, 720];
    return [...formats].reverse();
}

export function floppyDrawer(exhibit) {
    const choices = supportedFormats(exhibit);
    return `<form data-floppy-create class="floppy-create">
        <label>Disk name <input name="name" maxlength="48" placeholder="Untitled floppy"></label>
        <label>Capacity <select name="size">${choices.map(size =>
            `<option value="${size}">${formatLabel(size)}</option>`).join('')}</select></label>
        <label>Start with files <input name="files" type="file" multiple></label>
        <div class="media-buttons">
            <button class="button small" type="submit">Create floppy</button>
            <button class="button small" type="submit" name="mount" data-floppy-insert disabled>Create &amp; mount in B:</button>
        </div>
    </form>
    <p data-floppy-status aria-live="polite">Disks are saved in this browser and can be used in compatible PCs.</p>
    <div class="media-rack" data-floppy-list></div>`;
}

export function savedFloppyPicker(drive) {
    if (drive === 'cdrom') return '';
    return `<select data-pick-floppy="${drive}" aria-label="Mount a saved floppy in ${drive === 'fda' ? 'A:' : 'B:'}" disabled>
        <option>My Floppies…</option>
    </select>`;
}

function sameBytes(first, second) {
    return first.length === second.length && first.every((byte, index) => byte === second[index]);
}

export function attachMyFloppies(root, exhibit, { approveMount, insert, read, eject, show, running, run }) {
    const drawer = root.querySelector('#my-floppies');
    const form = drawer.querySelector('form');
    const list = drawer.querySelector('[data-floppy-list]');
    const status = drawer.querySelector('[data-floppy-status]');
    const createAndMount = form.querySelector('[data-floppy-insert]');
    const pickers = root.querySelectorAll('[data-pick-floppy]');
    const supported = supportedFormats(exhibit);
    const mounted = new Map();
    const channel = new BroadcastChannel('infinite-pc-floppies');
    let timer;
    let creating = false;

    const say = message => { status.textContent = message; };
    function button(label, action, disabled = false) {
        const control = document.createElement('button');
        control.type = 'button';
        control.className = 'button small';
        control.textContent = label;
        control.disabled = disabled;
        control.addEventListener('click', () => runUI(action));
        return control;
    }

    async function listDisks(openId) {
        const disks = await floppyStore();
        createAndMount.disabled = creating || !running();
        disks.sort((first, second) => first.name.localeCompare(second.name));
        const mountedIds = new Set([...mounted.values()].map(({ id }) => id));
        const available = disks.filter(({ id, size }) => supported.includes(size) && !mountedIds.has(id));
        for (const picker of pickers) {
            const placeholder = !running() || available.length ? 'My Floppies…' : 'My Floppies (none available)';
            picker.replaceChildren(new Option(placeholder, ''), ...available.map(({ id, name, size }) =>
                new Option(`${name} · ${formatLabel(size)}`, id)));
            picker.disabled = !running() || !available.length;
        }
        const active = document.activeElement;
        const focused = list.contains(active) ? active.closest('[data-floppy-id]')?.dataset.floppyId : undefined;
        openId ??= list.querySelector('details[open]')?.dataset.floppyId;
        const groups = new Map();
        const diskBays = new Map([...mounted].map(([drive, { id }]) => [id, drive]));
        for (const record of disks) {
            const { id, name, size } = record;
            const drive = diskBays.get(id);
            const format = mediaFormat({ size: size * 1024 });
            const item = document.createElement('details');
            item.className = 'software-card media-card';
            item.setAttribute('name', 'personal-media');
            item.dataset.floppyId = id;
            item.open = id === openId;
            item.innerHTML = `<summary class="media-tab">
                ${mediaFace(format)}
                <span class="media-label"></span>
                <span class="media-indicator" data-media-indicator hidden></span>
            </summary>
            <div class="media-controls"><p class="floppy-capacity"></p></div>`;
            item.querySelector('.media-label').textContent = name;
            showMediaSleeve(item, Boolean(drive), drive ? [drive === 'fda' ? 'A:' : 'B:'] : []);
            const compatible = supported.includes(size);
            item.querySelector('.floppy-capacity').textContent = compatible
                ? formatLabel(size) : `${formatLabel(size)} · Incompatible with this PC`;
            const controls = document.createElement('div');
            controls.className = 'media-buttons';
            if (drive) controls.append(button('Save & eject', () => run(() => detach(drive, { notify: true }))));
            else {
                const disabled = !running() || !compatible;
                controls.append(button('Mount in B:', () => run(() => mount('fdb', id)), disabled),
                    button('Mount in A:', () => run(() => mount('fda', id)), disabled));
            }
            controls.append(button('Rename', async () => {
                const next = window.prompt('Disk name', name)?.trim().slice(0, 48);
                if (!next || next === name) return;
                const updated = await floppyStore(id, current => current && { ...current, name: next });
                if (!updated) throw new Error('This floppy was deleted.');
                if (drive) show(drive, next);
                await changed();
            }), button('Download', async () => {
                const current = await floppyStore(id);
                if (current) download(current.image, current.name + '.img');
            }, Boolean(drive)), button('Delete', async () => {
                if (!window.confirm(`Delete “${name}” from this browser?`)) return;
                await navigator.locks.request('infinite-pc-floppy:' + id, { ifAvailable: true }, async lock => {
                    if (!lock) throw new Error('Eject this floppy before deleting it.');
                    await floppyStore(id, () => undefined);
                });
                say('Floppy deleted.');
                await changed();
            }, Boolean(drive)));
            item.querySelector('.media-controls').append(controls);
            if (!groups.has(format)) groups.set(format, []);
            groups.get(format).push(item);
        }
        if (!disks.length) {
            const empty = document.createElement('p');
            empty.className = 'floppy-empty';
            empty.textContent = 'No saved floppies yet.';
            list.replaceChildren(empty);
            return;
        }
        list.innerHTML = mediaBins.filter(([format]) => groups.has(format))
            .map(([format, label]) => mediaBinMarkup(format, label)).join('');
        for (const bin of list.children) {
            bin.querySelector('.media-bin-slots').append(...groups.get(bin.dataset.mediaBin));
        }
        if (focused) {
            const card = [...list.querySelectorAll('[data-floppy-id]')].find(item => item.dataset.floppyId === focused);
            const control = [...(card?.querySelectorAll('button:enabled') || [])]
                .find(button => button.textContent === active.textContent);
            (control || card?.querySelector('summary') || form.querySelector('[name=name]')).focus({ preventScroll: true });
        }
    }

    async function changed(openId) {
        channel.postMessage('changed');
        await listDisks(openId);
    }

    async function runUI(action) {
        try { await action(); }
        catch (error) { say(error.message); }
    }

    async function save(drive) {
        const active = mounted.get(drive);
        if (!active) return;
        const bytes = active.ejected || read(drive, active.id);
        if (sameBytes(bytes, active.bytes)) return;
        await floppyStore(active.id, record => record && { ...record, image: new Blob([bytes]) });
        active.bytes = bytes;
    }

    async function detach(drive, { notify = false, movement = notify } = {}) {
        const active = mounted.get(drive);
        if (!active) return;
        // PCem closes the image on eject and flushes its stdio buffers.
        if (!active.ejected) {
            active.ejected = await eject(drive, active.id);
            show(drive, undefined, undefined, movement);
        }
        await save(drive);
        active.release();
        mounted.delete(drive);
        if (!mounted.size) clearInterval(timer);
        if (notify) say('Floppy saved and ejected.');
        await listDisks();
    }

    function takeLock(id) {
        return new Promise((resolve, reject) => {
            navigator.locks.request('infinite-pc-floppy:' + id, { ifAvailable: true }, lock => {
                if (!lock) throw new Error('This floppy is already mounted. Eject it first.');
                return new Promise(done => resolve(done));
            }).catch(reject);
        });
    }

    function track(drive, floppy) {
        mounted.set(drive, floppy);
        clearInterval(timer);
        timer = setInterval(checkpoint, 2500);
    }

    async function mount(drive, id) {
        const release = await takeLock(id);
        try {
            const record = await floppyStore(id);
            if (!record || !supported.includes(record.size)) throw new Error('This floppy is unavailable for this PC.');
            if (approveMount(drive, record.name) !== 'insert') {
                release();
                return;
            }
            const bytes = new Uint8Array(await record.image.arrayBuffer());
            await detach(drive, { movement: true });
            await insert(drive, id, bytes.slice(), record.name);
            track(drive, { id, bytes, release });
        } catch (error) {
            release();
            throw error;
        }
        say(`Floppy mounted in ${drive === 'fda' ? 'A:' : 'B:'}.`);
        await listDisks(id);
    }

    // A resumed session already has its floppies in the drives. Keep saving to a stored floppy only while
    // it still matches the one in the drive, so a session cannot overwrite changes made elsewhere since.
    async function resume(drive, id) {
        const release = await takeLock(id).catch(() => undefined);
        if (!release) return false;
        const record = await floppyStore(id).catch(() => undefined);
        const bytes = record && new Uint8Array(await record.image.arrayBuffer());
        if (!bytes || !sameBytes(bytes, read(drive, id))) {
            release();
            return false;
        }
        track(drive, { id, bytes, release });
        show(drive, record.name);
        return true;
    }

    function checkpoint() {
        if (mounted.size && running()) runUI(() => run(async () => {
            for (const [drive, active] of mounted) if (!active.ejected) await save(drive);
        }));
    }

    for (const picker of pickers) {
        picker.addEventListener('change', () => {
            const id = picker.value;
            picker.value = '';
            if (id) runUI(() => run(() => mount(picker.dataset.pickFloppy, id)));
        });
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        const submit = form.querySelector('button');
        creating = true;
        submit.disabled = true;
        createAndMount.disabled = true;
        runUI(async () => {
            const fields = new FormData(form);
            const size = Number(fields.get('size'));
            const name = fields.get('name').trim() || 'Untitled floppy';
            const bytes = await transferFloppy(fields.getAll('files').filter(file => file.name), size);
            const id = crypto.randomUUID();
            await floppyStore(id, () => ({ id, name, size, image: new Blob([bytes]) }));
            form.reset();
            say(`${name} created. Mount it in B: or A: when the PC is running.`);
            await changed(id);
            if (event.submitter === createAndMount) await run(() => mount('fdb', id));
        }).finally(() => {
            creating = false;
            submit.disabled = false;
            createAndMount.disabled = !running();
        });
    });

    async function flush() {
        for (const drive of mounted.keys()) await detach(drive);
    }

    channel.onmessage = () => runUI(listDisks);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) checkpoint();
    });
    runUI(listDisks);
    return {
        detach,
        flush,
        resume,
        mountedIds: () => Object.fromEntries([...mounted].map(([drive, { id }]) => [drive, id])),
        refresh: () => runUI(listDisks),
    };
}
