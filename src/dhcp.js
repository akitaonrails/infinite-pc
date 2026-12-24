// The browser Ethernet segment has no default router. The FrogFind bridge can supply local DNS.
const server = [192, 168, 77, 1];
const mask = [255, 255, 255, 0];
const serverMac = [2, 0, 0, 77, 0, 1];
const broadcast = [255, 255, 255, 255];
const cookie = [99, 130, 83, 99];
const leaseSeconds = 7200;
const leaseKey = 'infinite-pc.dhcp.leases.v1';

function readRequest(frame) {
    if (!(frame instanceof Uint8Array) || frame.length < 282 || frame.length > 1518) return;
    const header = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    const ipLength = (frame[14] & 15) * 4;
    const udp = 14 + ipLength;
    if (header.getUint16(12) !== 0x0800 || frame[14] >> 4 !== 4 || ipLength < 20
        || frame[23] !== 17 || (header.getUint16(20) & 0x3fff) !== 0 || udp + 248 > frame.length
        || header.getUint16(udp + 2) !== 67) return;
    // Red Hat 4.2's dhcpcd uses an ephemeral source port and listens on 68.
    const sourcePort = header.getUint16(udp);
    if (sourcePort !== 68 && sourcePort < 1024) return;
    const end = udp + header.getUint16(udp + 4);
    if (end > frame.length || end > 14 + header.getUint16(16) || end < udp + 248) return;
    const data = frame.subarray(udp + 8, end);
    if (data[0] !== 1 || data[1] !== 1 || data[2] !== 6 || !cookie.every((byte, i) => data[236 + i] === byte)) return;
    const options = new Map();
    for (let offset = 240; offset < data.length;) {
        const code = data[offset++];
        if (code === 255) break;
        if (code === 0) continue;
        const length = data[offset++];
        if (length === undefined || offset + length > data.length) return;
        options.set(code, data.subarray(offset, offset + length));
        offset += length;
    }
    return { data, options, mac: Array.from(data.subarray(28, 34)).join(':') };
}

function checksum(data, sum = 0) {
    for (let i = 0; i < data.length; i += 2) {
        sum += (data[i] << 8) | (data[i + 1] || 0);
    }
    while (sum > 0xffff) sum = (sum & 0xffff) + (sum >>> 16);
    return ~sum & 0xffff;
}

function reply(request, type, host, dns) {
    const frame = new Uint8Array(342);
    const header = new DataView(frame.buffer);
    const { data } = request;
    const client = type === 5 && data.subarray(12, 16).some(Boolean) ? data.subarray(12, 16) : null;
    frame.set(client ? data.subarray(28, 34) : [255, 255, 255, 255, 255, 255], 0);
    frame.set(serverMac, 6);
    header.setUint16(12, 0x0800);
    frame[14] = 0x45;
    header.setUint16(16, frame.length - 14);
    frame[22] = 64;
    frame[23] = 17;
    frame.set(server, 26);
    frame.set(client || broadcast, 30);
    header.setUint16(24, checksum(frame.subarray(14, 34)));
    header.setUint16(34, 67);
    header.setUint16(36, 68);
    header.setUint16(38, frame.length - 34);

    frame[42] = 2;
    frame.set(data.subarray(1, 3), 43);
    frame.set(data.subarray(4, 8), 46);
    frame.set(data.subarray(10, 12), 52);
    if (host) frame.set([192, 168, 77, host], 58);
    frame.set(data.subarray(28, 44), 70);
    frame.set(cookie, 278);
    const options = [53, 1, type, 54, 4, ...server];
    if (host) {
        options.push(51, 4, 0, 0, leaseSeconds >> 8, leaseSeconds & 255, 1, 4, ...mask);
        if (dns) options.push(6, 4, ...server);
        const name = request.options.get(12);
        if (name?.length && name.length <= 32 && /^[a-z0-9.-]+$/i.test(String.fromCharCode(...name))) {
            options.push(12, name.length, ...name);
        }
    }
    frame.set([...options, 255], 282);
    const udpLength = frame.length - 34;
    const pseudoHeader = [...server, ...(client || broadcast), 0, 17, udpLength >> 8, udpLength & 255];
    header.setUint16(40, checksum(frame.subarray(34), ~checksum(pseudoHeader) & 0xffff) || 0xffff);
    return frame;
}

export function dhcpReply(frame, leases, now, dns = false) {
    const request = readRequest(frame);
    if (!request) return;
    const { data, mac, options } = request;
    const type = options.get(53)?.[0];
    const target = options.get(54);
    if ((type !== 1 && type !== 3) || (target && !server.every((byte, i) => target[i] === byte))) return;

    for (const [key, lease] of Object.entries(leases)) {
        if (lease.expires <= now) delete leases[key];
    }
    const occupied = new Set(Object.values(leases).map(lease => lease.host));
    const requested = options.get(50) || data.subarray(12, 16);
    const inPool = requested.length === 4 && server.slice(0, 3).every((byte, i) => requested[i] === byte)
        && requested[3] >= 100 && requested[3] <= 254;
    let host = leases[mac]?.host;
    if (type === 3) {
        if (!inPool || (host ? requested[3] !== host : occupied.has(requested[3]))) return reply(request, 6);
        host = requested[3];
    } else if (!host) {
        if (inPool && !occupied.has(requested[3])) host = requested[3];
        else for (let candidate = 100; candidate <= 254; candidate++) {
            if (!occupied.has(candidate)) {
                host = candidate;
                break;
            }
        }
    }
    if (!host) return;
    leases[mac] = { host, expires: now + (type === 1 && !leases[mac] ? 60 : leaseSeconds) * 1000 };
    return reply(request, type === 1 ? 2 : 5, host, dns);
}

function arpReply(frame) {
    if (!(frame instanceof Uint8Array) || frame.length < 42 || frame.length > 1518) return;
    const header = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    if (header.getUint16(12) !== 0x0806 || header.getUint16(14) !== 1
        || header.getUint16(16) !== 0x0800 || header.getUint16(18) !== 0x0604
        || header.getUint16(20) !== 1 || !server.every((byte, i) => frame[38 + i] === byte)) return;
    const reply = new Uint8Array(60);
    reply.set(frame.subarray(6, 12));
    reply.set(serverMac, 6);
    reply.set(frame.subarray(12, 20), 12);
    reply[21] = 2;
    reply.set(serverMac, 22);
    reply.set(server, 28);
    reply.set(frame.subarray(22, 32), 32);
    return reply;
}

// One exhibit tab serves DHCP for all other tabs, including its own emulator.
export function startBrowserDhcp(channelName, getBridge) {
    if (!navigator.locks || !window.BroadcastChannel) return () => {};
    const controller = new AbortController();
    let stop;
    navigator.locks.request(leaseKey, { signal: controller.signal }, async () => {
        const openBridge = await getBridge?.();
        if (controller.signal.aborted) return;
        const channel = new BroadcastChannel(channelName);
        const handleBridge = openBridge?.(channel, server, serverMac);
        let leases = {};
        try { leases = JSON.parse(localStorage.getItem(leaseKey)) || {}; } catch { /* storage disabled */ }
        channel.onmessage = ({ data }) => {
            const arp = arpReply(data);
            if (arp) {
                channel.postMessage(arp);
                return;
            }
            const response = dhcpReply(data, leases, Date.now(), Boolean(handleBridge));
            if (!response) {
                handleBridge?.(data);
                return;
            }
            try { localStorage.setItem(leaseKey, JSON.stringify(leases)); } catch { /* keep current leases */ }
            channel.postMessage(response);
        };
        await new Promise(resolve => { stop = resolve; });
        channel.close();
    }).catch(error => {
        if (error.name !== 'AbortError') console.warn('Browser DHCP unavailable', error);
    });
    return () => {
        controller.abort();
        stop?.();
    };
}
