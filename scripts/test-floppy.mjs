import assert from 'node:assert/strict';
import test from 'node:test';
import { skipVerifyTransfers, transferFiles, transferFloppy, useTwoSidedLayout } from '../src/floppy.js';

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

test('360 KB disks read from both sides in a 3½-inch drive', () => {
    const misread = { max_track: 80, max_head: 1, max_sect: 9 };
    useTwoSidedLayout(misread);
    assert.deepEqual(misread, { max_track: 40, max_head: 2, max_sect: 9 });
    for (const [max_track, max_head, max_sect] of [[80, 2, 18], [80, 2, 9], [40, 2, 9], [40, 1, 8]]) {
        const drive = { max_track, max_head, max_sect };
        useTwoSidedLayout(drive);
        assert.deepEqual(drive, { max_track, max_head, max_sect });
    }
});

test('Verify transfers finish without copying to memory', () => {
    const copied = [];
    const copy = name => (buffer, start, length, channel, done) => {
        copied.push([name, channel]);
        done(false);
    };
    const dma = { channel_mode: [0x46, 0x4a, 0x42], do_read: copy('read'), do_write: copy('write') };
    skipVerifyTransfers(dma);
    const errors = [];
    for (const name of ['do_read', 'do_write']) {
        for (const channel of [0, 1, 2]) dma[name](null, 0, 512, channel, error => errors.push(error));
    }
    assert.deepEqual(copied, [['read', 0], ['read', 1], ['write', 0], ['write', 1]]);
    assert.deepEqual(errors, Array(6).fill(false));
});
