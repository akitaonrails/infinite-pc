import assert from 'node:assert/strict';
import test from 'node:test';
import { holdVerticalRetrace } from '../src/vga-retrace.js';

function machine(graphical_mode) {
    // v86 clears the retrace bit on the first read.
    const vga = {
        graphical_mode, status: 0,
        update_vertical_retrace() { this.status |= 8; },
        read() { const value = this.status; this.status = 0; return value; },
    };
    const ports = { 0x3ba: { device: vga, read8: vga.read }, 0x3da: { device: vga, read8: vga.read } };
    let time = 5;
    const cpu = { io: { ports }, devices: { vga } };
    holdVerticalRetrace(cpu, () => time);
    return { vga, read: port => ports[port].read8.call(vga, port), wait: ms => { time += ms; } };
}

test('Vertical retrace lasts for more than one read, then ends', () => {
    const { vga, read, wait } = machine(true);
    assert.equal(read(0x3da) & 8, 0);
    vga.update_vertical_retrace();
    for (const port of [0x3da, 0x3da, 0x3ba]) assert.equal(read(port) & 9, 9);
    wait(1);
    assert.equal(read(0x3da) & 8, 0);
    vga.update_vertical_retrace();
    assert.equal(read(0x3da) & 8, 8);
});

test('Text mode keeps the original status', () => {
    const { vga, read } = machine(false);
    vga.update_vertical_retrace();
    assert.equal(read(0x3da), 8);
    assert.equal(read(0x3da), 0);
});
