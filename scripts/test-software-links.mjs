import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { linkedMountOptions, mountDecision, mountSoftwareDisk } from '../src/drive-controls.js';
import { exhibitForSoftware, linkedSoftware, shareButton, softwareLink } from '../src/software-links.js';
import { software, softwareFor } from '../src/software.js';

const catalog = JSON.parse(readFileSync(new URL('../src/catalog.json', import.meta.url), 'utf8'));
const byId = id => catalog.find(exhibit => exhibit.id === id);
const floppyOnly = ['pcdos-100', 'pcdos-200', 'msdos-4-beta', 'win-101', 'os2-debugger'];
const isInstalled = exhibit => !floppyOnly.includes(exhibit.id);
const opensOn = item => exhibitForSoftware(item, catalog.filter(exhibit => softwareFor(exhibit, [item]).length), isInstalled)?.id;

test('A link names its PC and title, and survives a round trip', () => {
    const link = softwareLink(byId('msdos-622'), { source: 'game/dune-2' });
    assert.equal(link, '/1994/msdos-622?software=game/dune-2');
    for (const { source } of [...software, { source: 'odd/a&b=c d+e#f' }]) {
        const url = new URL(softwareLink(byId('win95'), { source }), 'https://infinitepc.org');
        assert.equal(url.pathname, '/1995/win95');
        assert.equal(url.hash, '');
        assert.equal(linkedSoftware(url.search), source);
    }
    assert.equal(linkedSoftware('?disk=abc'), null);
});

test('Titles have unique identities, because links use them', () => {
    assert.equal(new Set(software.map(item => item.source)).size, software.length);
});

test('The library opens a title on an installed PC of its platform and era', () => {
    const game = (gameYear, families, years) => ({ source: 'game/x', gameYear, families, years });
    assert.equal(opensOn(game(1998, ['Windows'], [1995, 2000])), 'win98se');
    assert.equal(opensOn(game(1995, ['Windows'], [1995, 2000])), 'win95');
    assert.equal(opensOn(game(1996, ['DOS'], [1994, 1994])), 'msdos-622');
    // The multitasking beta also runs it, but starts from a floppy.
    assert.equal(opensOn(game(1984, ['DOS'], [1984, 1994])), 'msdos-330');
    assert.equal(opensOn({ source: 'x', families: ['DOS', 'Windows'], years: [1991, 1994] }), 'msdos-622');
    assert.equal(opensOn({ source: 'x', families: ['Windows', 'Windows NT'], years: [1995, 2000] }), 'win95');
    assert.equal(opensOn({ source: 'x', families: ['Windows'], years: [1985, 1987] }), 'win-203');
    assert.equal(opensOn(game(1994, ['OS/2'], [1994, 1996])), 'os2-warp3');
    assert.equal(opensOn(game(1994, ['Other'], [1970, 1971])), undefined);
});

test('Every title that a PC offers has a PC to open on', () => {
    for (const item of software) {
        const offered = catalog.some(exhibit => softwareFor(exhibit, [item]).length);
        assert.equal(Boolean(opensOn(item)), offered, item.name);
    }
});

test('The share button escapes the title', () => {
    const html = shareButton(byId('win95'), { source: 'a"b', name: '<b>"Quoted"</b>' });
    assert.doesNotMatch(html, /<b>/);
    assert.match(html, /data-share-link="\/1995\/win95\?software=a%22b"/);
});

test('A link replaces the disks the site inserted, but asks before removing a disk with changes', () => {
    const { fresh, resumed } = linkedMountOptions;
    const cd = { drive: 'cdrom', name: 'Game' };
    const floppy = { drive: 'fda', name: 'Disk 1' };
    const catalogCD = { entry: { drive: 'cdrom' } };
    const catalogFloppy = { entry: { drive: 'fdb' } };
    assert.equal(mountDecision(catalogCD, { entry: cd }), 'confirm');
    assert.equal(mountDecision(catalogCD, { entry: cd, ...fresh }), 'insert');
    assert.equal(mountDecision(catalogCD, { entry: cd, ...resumed }), 'insert');
    assert.equal(mountDecision(catalogFloppy, { entry: floppy, ...fresh }), 'insert');
    assert.equal(mountDecision(catalogFloppy, { entry: floppy, ...resumed }), 'confirm');
    // The visitor's own images and floppies have no catalog entry.
    assert.equal(mountDecision({ name: 'mine.iso' }, { entry: cd, ...fresh }), 'confirm');
    assert.equal(mountDecision({ entry: cd }, { entry: cd, ...fresh }), 'already-mounted');
});

test('Mounting passes the caller options to the drive', async () => {
    const image = { options: [{ value: '0' }], selectedIndex: 0, dispatchEvent() {} };
    const status = { dataset: {} };
    const parts = { '[data-software-image]': image, '[aria-live]': status };
    const controls = {
        dataset: {}, querySelector: selector => parts[selector] ?? null, dispatchEvent() {},
        closest: () => ({ querySelector: () => null }),
    };
    const entry = { drive: 'cdrom', name: 'Game' };
    let received;
    await mountSoftwareDisk({ closest: () => controls }, [entry], async (drive, mounted, options) => {
        received = { drive, mounted, replaceable: options.replaceable };
    }, linkedMountOptions.resumed);
    assert.deepEqual(received, { drive: 'cdrom', mounted: entry, replaceable: ['cdrom'] });
});
