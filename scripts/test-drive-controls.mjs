import assert from 'node:assert/strict';
import test from 'node:test';
import { checkpointMedia, mountDecision, softwareMountSelection } from '../src/drive-controls.js';

const first = { name: 'Installer', drive: 'fda', url: '/media/objects/first.img' };
const second = { name: 'Installer', drive: 'fda', url: '/media/objects/second.img' };
const optical = { name: 'Library CD', drive: 'cdrom', url: '/media/objects/library.iso' };
const entries = [first, second, optical];
const options = entries.map((_, index) => ({ value: String(index) }));

test('An empty bay and an already mounted catalog disk require no replacement prompt', () => {
    assert.equal(mountDecision(undefined, { entry: first }), 'insert');
    assert.equal(mountDecision({ entry: first }, { entry: first }), 'already-mounted');
});

test('A different image or a local disk requires confirmation for an occupied bay', () => {
    assert.equal(mountDecision({ entry: first }, { entry: second }), 'confirm');
    assert.equal(mountDecision({ entry: first }), 'confirm');
    assert.equal(mountDecision({ name: first.name }, { entry: first }), 'confirm');
});

test('Next swaps the previous volume but asks before ejecting any intervening disk', () => {
    const next = { entry: second, nextFrom: first };
    assert.equal(mountDecision({ entry: first }, next), 'insert');
    assert.equal(mountDecision({ entry: optical }, next), 'confirm');
    assert.equal(mountDecision({ name: first.name }, next), 'confirm');
});

test('Mount next retains the mounted floppy bay after the picker changes', () => {
    const selection = softwareMountSelection({
        entries, options, advance: true, previousIndex: '0', previousDrive: 'fdb', floppyDrive: 'fda',
    });
    assert.deepEqual(selection, { index: 1, entry: second, drive: 'fdb' });
});

test('Optical media always uses CD-ROM and the last disk cannot advance', () => {
    assert.deepEqual(softwareMountSelection({ entries, options, selectedIndex: 2, floppyDrive: 'fdb' }),
        { index: 2, entry: optical, drive: 'cdrom' });
    assert.equal(softwareMountSelection({ entries, options, advance: true, previousIndex: '2' }), undefined);
});

test('Resuming identifies same-name media by URL even after the catalog is reordered', () => {
    const checkpoint = { names: ['Empty', 'Installer', 'Library CD'],
        mediaUrls: { fdb: second.url, cdrom: optical.url } };
    assert.deepEqual(checkpointMedia(checkpoint, [second, optical, first]), [
        { drive: 'fda' },
        { drive: 'fdb', name: 'Installer', entry: second },
        { drive: 'cdrom', name: 'Library CD', entry: optical },
    ]);
});

test('Old checkpoints retain display names and only recognize an unambiguous catalog image', () => {
    const checkpoint = { names: ['Installer', 'Personal floppy', 'Library CD'] };
    assert.deepEqual(checkpointMedia(checkpoint, entries), [
        { drive: 'fda', name: 'Installer', entry: undefined },
        { drive: 'fdb', name: 'Personal floppy', entry: undefined },
        { drive: 'cdrom', name: 'Library CD', entry: optical },
    ]);
});

test('A local disk with a catalog name stays local in a new checkpoint', () => {
    const checkpoint = { names: ['Empty', 'Empty', 'Library CD'], mediaUrls: {} };
    assert.deepEqual(checkpointMedia(checkpoint, entries)[2], { drive: 'cdrom', name: 'Library CD' });
});
