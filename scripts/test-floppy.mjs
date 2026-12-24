import assert from 'node:assert/strict';
import test from 'node:test';
import { transferFiles, transferFloppy } from '../src/floppy.js';

test('A transfer floppy round-trips fragmented lengths and empty files', async () => {
    const bytes = Uint8Array.from({ length: 1200 }, (_, i) => i % 251);
    const disk = await transferFloppy([new File([bytes], 'notes.txt'), new File([], 'empty')]);
    assert.deepEqual(transferFiles(disk), [
        { name: 'NOTES.TXT', content: bytes },
        { name: 'EMPTY', content: new Uint8Array() },
    ]);
});

test('The writer rejects DOS name collisions, oversized files and unknown formats', async () => {
    const first = new File([], '12345678-one.txt');
    const second = new File([], '12345678-two.txt');
    await assert.rejects(transferFloppy([first, second]), /same DOS name/);
    await assert.rejects(transferFloppy([new File([new Uint8Array(160 * 1024)], 'big.bin')], 160), /capacity/);
    await assert.rejects(transferFloppy([], 320), /supported floppy size/);
});

test('The transfer reader skips a cyclic FAT chain and rejects incompatible layouts', async () => {
    const floppy = await transferFloppy([new File([new Uint8Array(513)], 'cycle.bin')]);
    // FAT12 entry for cluster 2 points back to itself.
    floppy[515] = 2;
    floppy[516] &= 0xf0;
    assert.deepEqual(transferFiles(floppy), []);
    const smaller = await transferFloppy([], 360);
    assert.equal(smaller.length, 360 * 1024);
    assert.throws(() => transferFiles(smaller), /transfer floppy/);
});
