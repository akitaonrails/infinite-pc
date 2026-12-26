import assert from 'node:assert/strict';
import test from 'node:test';
import { carouselTarget } from '../src/carousel.js';
import { mediaFormat } from '../src/media-drawer.js';
import { categoryFilterMarkup, mediaKinds } from '../src/media-filter.js';
import { softwareCategory } from '../src/software-categories.js';
import { software } from '../src/software.js';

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

test('The media filter files a release under every medium it ships on', () => {
    assert.deepEqual(mediaKinds([flexible, flexible]), ['floppy']);
    assert.deepEqual(mediaKinds([rigid, optical]), ['floppy', 'cdrom']);
    assert.deepEqual(mediaKinds([], 'CD'), ['cdrom']);
    assert.deepEqual(mediaKinds([], '5¼-inch floppies'), ['floppy']);
});

test('Every program has a category, and the buttons list only those on the shelf', () => {
    assert.deepEqual(software.filter(title => softwareCategory(title) === 'Other'), []);
    const markup = categoryFilterMarkup([{ source: 'game/doom', gameYear: 1993 }, { source: 'winzip/6x' }]);
    assert.deepEqual([...markup.matchAll(/data-filter-value="([^"]*)"/g)].map(match => match[1]), ['', 'Games', 'Utilities']);
});

test('Navigation keys move along the shelf and stop at its ends', () => {
    const middle = { current: 5, count: 20, page: 6 };
    assert.equal(carouselTarget('ArrowLeft', middle), 4);
    assert.equal(carouselTarget('ArrowRight', middle), 6);
    assert.equal(carouselTarget('PageUp', middle), 0);
    assert.equal(carouselTarget('PageDown', middle), 11);
    assert.equal(carouselTarget('Home', middle), 0);
    assert.equal(carouselTarget('End', middle), 19);
    assert.equal(carouselTarget('PageDown', { ...middle, current: 18 }), 19);
    assert.equal(carouselTarget('Enter', middle), -1);
    assert.equal(carouselTarget('Home', { current: 0, count: 0, page: 6 }), -1);
});
