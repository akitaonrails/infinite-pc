import assert from 'node:assert/strict';
import test from 'node:test';
import { onCatalogReturn, warnBeforeUnload } from '../src/workbench.js';

function click(root, options = {}) {
    const event = new Event('click', { cancelable: true });
    Object.defineProperty(event, 'target', { value: { closest: selector => selector.includes('.leave-pc') } });
    Object.assign(event, { button: 0, ...options });
    root.dispatchEvent(event);
    return event.defaultPrevented;
}

test('Leaving a running PC saves first, and a stopped PC follows the link', () => {
    const root = new EventTarget();
    let running = true;
    let saves = 0;
    onCatalogReturn(root, () => running, () => saves++);
    assert.equal(click(root), true);
    assert.equal(click(root, { metaKey: true }), false);
    running = false;
    assert.equal(click(root), false);
    assert.equal(saves, 1);
});

test('The browser asks before unloading only while a session is unsaved', t => {
    const page = new EventTarget();
    globalThis.addEventListener = page.addEventListener.bind(page);
    t.after(() => delete globalThis.addEventListener);
    let unsaved = true;
    warnBeforeUnload(() => unsaved);
    const unload = () => !page.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    assert.equal(unload(), true);
    unsaved = false;
    assert.equal(unload(), false);
});
