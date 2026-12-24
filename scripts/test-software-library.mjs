import assert from 'node:assert/strict';
import test from 'node:test';
import { collectLibraryMedia, compatibleLibraryMedia, software, softwareFor, visibleSoftwareTitles } from '../src/software.js';

const dos = { id: 'msdos-622', family: 'DOS', year: 1994 };
const windows95 = { id: 'win95', family: 'Windows', year: 1995 };
const windowsMe = { id: 'winme', family: 'Windows', year: 2000 };
const floppy = { name: 'Setup disk 1', drive: 'fda', url: '/media/objects/floppy.img' };
const cd = { name: 'Setup CD', drive: 'cdrom', url: '/media/objects/disc.iso' };
const hard = { name: 'System disk', drive: 'hda', url: '/media/objects/system.img' };

test('A title can be limited to one exhibit and to the guest network it needs', () => {
    const dialer = { families: ['DOS'], years: [1987, 1999], requiresNetwork: 'mtcp' };
    const addOn = { families: ['Windows'], years: [1995, 2000], exhibits: ['win95'] };
    const titles = [dialer, addOn];
    assert.deepEqual(softwareFor(dos, titles), []);
    assert.deepEqual(softwareFor(dos, titles, 'mtcp'), [dialer]);
    assert.deepEqual(softwareFor(windows95, titles), [addOn]);
    assert.deepEqual(softwareFor(windowsMe, titles), []);
});

test('A guest only offers images supported by its drives', () => {
    const entries = [floppy, cd];
    assert.deepEqual(compatibleLibraryMedia(entries, ['fda']), [floppy]);
    assert.deepEqual(compatibleLibraryMedia(entries, ['cdrom']), [cd]);
    assert.deepEqual(compatibleLibraryMedia(entries, []), []);
});

test('Bundled apps reuse real installation disks and never expose the hard drive as software', () => {
    const titles = [{ source: 'geoworks', bundledWith: 'geos' }];
    const media = { geos: [hard, floppy, cd], library: [] };
    assert.deepEqual(collectLibraryMedia(media, titles), [
        { ...floppy, software: 'geoworks' },
        { ...cd, software: 'geoworks' },
    ]);
    assert.deepEqual(media.library, []);
});

test('Explicit media wins over bundled media and missing exhibits stay pending', () => {
    const explicit = { ...cd, software: 'geoworks' };
    const title = { source: 'geoworks', bundledWith: 'geos' };
    assert.deepEqual(collectLibraryMedia({ library: [explicit], geos: [floppy] }, [title]), [explicit]);
    assert.deepEqual(collectLibraryMedia({}, [title]), []);
});

test('Windows exhibits offer the Visual Basic and Delphi versions assigned to their era', () => {
    const releases = (id, year) => softwareFor({ id, family: 'Windows', year })
        .filter(item => item.source.startsWith('delphi/') || item.source.startsWith('microsoft-visual-bas/'))
        .map(item => item.source);
    assert.deepEqual(releases('win-30', 1990), ['microsoft-visual-bas/10']);
    assert.deepEqual(releases('win-31', 1992), ['microsoft-visual-bas/30', 'delphi/1x']);
    assert.deepEqual(releases('win95', 1995), ['microsoft-visual-bas/40', 'delphi/2x']);
    assert.deepEqual(releases('win98se', 1999), ['microsoft-visual-bas/60', 'delphi/6x']);
    assert.deepEqual(releases('winme', 2000), ['microsoft-visual-bas/60', 'delphi/6x']);
});

test('DOS developer tools stay off the earliest PC DOS exhibit', () => {
    const releases = (id, year) => softwareFor({ id, family: 'DOS', year })
        .filter(item => /turbo-pascal\/|borland-turbo-c\/|clipper\//.test(item.source))
        .map(item => item.source);
    assert.deepEqual(releases('pcdos-100', 1981), []);
    assert.deepEqual(releases('pcdos-200', 1983), ['borland-turbo-c/2x']);
    assert.deepEqual(releases('msdos-330', 1987), ['turbo-pascal/7x', 'borland-turbo-c/2x', 'clipper/summer87']);
    assert.deepEqual(releases('freedos', 2025), ['turbo-pascal/7x', 'borland-turbo-c/2x', 'clipper/52']);
});

test('Optional software titles stay out of the library until there is real media', () => {
    const flash = software.find(item => item.source === 'flash/4x');
    const office = software.find(item => item.source === 'microsoft-office/2000');
    assert.deepEqual(visibleSoftwareTitles([flash, office], [{ ...cd, software: flash.source }]), [flash]);
    assert.deepEqual(softwareFor(windows95, [flash, office]), [flash]);
    assert.deepEqual(softwareFor(windowsMe, [flash, office]), [office]);
});
