import assert from 'node:assert/strict';
import test from 'node:test';
import { reportSkippedChanges, retryChange } from '../src/pcem-media.js';

function emulator(busyCalls) {
    const messages = [];
    const change = name => function () {
        if (busyCalls-- > 0) this.onMessage('Emulator not responding', 'details', true);
        else this.onMessage('Done', name, false);
    };
    return { messages, onMessage: (...message) => messages.push(message),
        fddLoad: change('fddLoad'), fddEject: change('fddEject'), cdLoad: change('cdLoad'), cdEject: change('cdEject') };
}

test('A disk change that PCem skipped is an error, and other messages still arrive', () => {
    const emu = emulator(1);
    const { onMessage } = emu;
    reportSkippedChanges(emu);
    assert.throws(() => emu.cdLoad('disc.iso'), /busy/);
    assert.equal(emu.onMessage, onMessage);
    emu.fddEject(0);
    assert.deepEqual(emu.messages, [['Done', 'fddEject', false]]);
});

test('A skipped disk change is tried again before it fails', async () => {
    const emu = emulator(2);
    reportSkippedChanges(emu);
    await retryChange(() => emu.fddLoad(0, 'disk.img'), 3, 0);
    assert.equal(emu.messages.length, 1);

    const stuck = emulator(9);
    reportSkippedChanges(stuck);
    await assert.rejects(retryChange(() => stuck.fddLoad(0, 'disk.img'), 3, 0), /busy/);
});
