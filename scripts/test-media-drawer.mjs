import assert from 'node:assert/strict';
import test from 'node:test';
import { mediaBin, mediaFormat } from '../src/media-drawer.js';

const flexible = { drive: 'fda', size: 360 * 1024 };
const rigid = { drive: 'fdb', size: 1440 * 1024 };
const optical = { drive: 'cdrom', size: flexible.size };

test('Media cases follow the disk format rather than bay or file size alone', () => {
    assert.equal(mediaFormat(flexible), 'floppy-525');
    assert.equal(mediaFormat(rigid), 'floppy-35');
    assert.equal(mediaFormat(optical), 'cd-case');
    assert.equal(mediaFormat({ drive: 'fda', name: 'Release 3.5' }), 'mixed');
    assert.equal(mediaFormat({ drive: 'fda', name: 'Release (3.5-inch floppy)' }), 'floppy-35');
});

test('A release is filed by its media group, with bins for mixed releases and pending titles', () => {
    assert.equal(mediaBin([flexible, flexible]), 'floppy-525');
    assert.equal(mediaBin([rigid, optical]), 'mixed');
    assert.equal(mediaBin([]), 'pending');
});
