import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dhcpReply } from '../src/dhcp.js';

function packet(type, lastMacByte, { preferred, server, source = 68 } = {}) {
    const frame = new Uint8Array(342);
    const view = new DataView(frame.buffer);
    view.setUint16(12, 0x0800);
    frame[14] = 0x45;
    view.setUint16(16, frame.length - 14);
    frame[23] = 17;
    view.setUint16(34, source);
    view.setUint16(36, 67);
    view.setUint16(38, frame.length - 34);
    frame.set([1, 1, 6], 42);
    frame.set([0xaa, 0xbb, 0xcc, 0xdd], 46);
    frame.set([2, 0, 0, 0, 0, lastMacByte], 70);
    frame.set([99, 130, 83, 99, 53, 1, type], 278);
    const rest = [];
    if (preferred) rest.push(50, 4, ...preferred);
    if (server) rest.push(54, 4, ...server);
    frame.set([...rest, 255], 285);
    return frame;
}

test('clients receive distinct addresses and the acknowledgement has no gateway or DNS', () => {
    const leases = {};
    const first = dhcpReply(packet(1, 1), leases, 1000);
    const second = dhcpReply(packet(1, 2), leases, 1000);
    assert.equal(first[284], 2);
    assert.notEqual(first[61], second[61]);
    const address = Array.from(first.subarray(58, 62));
    const ack = dhcpReply(packet(3, 1, { preferred: address, server: [192, 168, 77, 1] }), leases, 1100);
    assert.equal(ack[284], 5);
    assert.deepEqual(Array.from(ack.subarray(58, 62)), address);
    assert.deepEqual(Array.from(ack.subarray(285, 304)), [
        54, 4, 192, 168, 77, 1,
        51, 4, 0, 0, 28, 32,
        1, 4, 255, 255, 255, 0,
        255,
    ]);
});

test('Red Hat 4.2 can transmit from an ephemeral port and receive on port 68', () => {
    const answer = dhcpReply(packet(1, 1, { source: 1026 }), {}, 1000);
    assert.equal(new DataView(answer.buffer).getUint16(36), 68);
});

test('the FrogFind bridge adds local DNS without advertising a gateway', () => {
    const leases = {};
    const offer = dhcpReply(packet(1, 1), leases, 1000, true);
    const address = Array.from(offer.subarray(58, 62));
    const ack = dhcpReply(packet(3, 1, { preferred: address }), leases, 1100, true);
    assert.deepEqual(Array.from(ack.subarray(303, 310)), [6, 4, 192, 168, 77, 1, 255]);
});

test('requests for the old subnet are rejected and malformed frames are ignored', () => {
    const leases = {};
    const oldAddress = dhcpReply(packet(3, 1, { preferred: [10, 0, 0, 2] }), leases, 1000);
    assert.equal(oldAddress[284], 6);
    assert.equal(dhcpReply(packet(3, 1, { server: [10, 0, 0, 1] }), leases, 1000), undefined);
    assert.equal(dhcpReply(packet(1, 1).subarray(0, 280), leases, 1000), undefined);
    assert.deepEqual(leases, {});
});
