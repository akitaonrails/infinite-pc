import { create_eth_encoder_buf, handle_fake_networking } from './vendor/v86/fake-network.js';

const hosts = new Set(['frogfind.com', 'www.frogfind.com']);
const bridgeIp = '192.168.77.1';
const prefix = '/bridge/frogfind';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const maxRequest = 8192;
const maxBody = 1024 * 1024;
const maxConnections = 16;

export async function frogFindAvailable() {
    try {
        const response = await fetch(prefix + '/status', { signal: AbortSignal.timeout(2500) });
        return response.status === 204 && response.headers.get('X-Infinite-PC-Bridge') === 'frogfind-v1';
    } catch {
        return false;
    }
}

function frogFindRequest(request) {
    const [line, ...headers] = request.split('\r\n');
    const match = /^GET ([^\s]+)(?: HTTP\/1\.[01])?$/.exec(line);
    if (!match) return;
    const host = headers.find(header => /^host:/i.test(header))?.slice(5).trim().toLowerCase().replace(/:80$/, '');
    if (host && !hosts.has(host) && host !== bridgeIp) return;
    const path = match[1];
    if (path.startsWith('//') || path.includes('\\')) return;
    if (!path.startsWith('/') && !path.startsWith('http://')) return;
    const target = new URL(path, 'http://frogfind.com');
    if (target.protocol !== 'http:' || target.username || target.password || target.port
        || (!hosts.has(target.hostname) && target.hostname !== bridgeIp)) return;
    return {
        path: target.pathname + target.search,
        guestHost: host === bridgeIp || target.hostname === bridgeIp ? bridgeIp : 'frogfind.com',
    };
}

function guestLocation(location, guestHost) {
    if (!location) return '';
    const target = new URL(location, 'https://frogfind.com');
    if (!hosts.has(target.hostname) || !['http:', 'https:'].includes(target.protocol)
        || target.username || target.password || target.port) return '';
    return `http://${guestHost}` + target.pathname + target.search + target.hash;
}

async function readBody(response) {
    const reader = response.body?.getReader();
    if (!reader) return new Uint8Array();
    const chunks = [];
    let length = 0;
    while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > maxBody) {
            await reader.cancel();
            throw new Error('FrogFind response exceeds the bridge limit.');
        }
        chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
    }
    return bytes;
}

function httpReply(conn, status, type, body, location = '') {
    const statusText = { 200: 'OK', 301: 'Moved Permanently', 302: 'Found', 303: 'See Other',
        307: 'Temporary Redirect', 308: 'Permanent Redirect', 400: 'Bad Request',
        403: 'Forbidden', 404: 'Not Found', 429: 'Too Many Requests', 502: 'Bad Gateway' }[status] || 'FrogFind';
    const head = `HTTP/1.0 ${status} ${statusText}\r\nContent-Type: ${type}\r\nContent-Length: ${body.length}\r\n`
        + (location ? `Location: ${location}\r\n` : '') + 'Connection: close\r\n\r\n';
    conn.writev([encoder.encode(head), body]);
    conn.close();
}

async function loadPage(conn, request, signal) {
    let target;
    try { target = frogFindRequest(request); }
    catch { /* An invalid request cannot name an upstream page. */ }
    if (!target) {
        httpReply(conn, 403, 'text/plain', encoder.encode('Open http://frogfind.com/ to use the FrogFind bridge.'));
        return;
    }
    try {
        const response = await fetch(prefix + '/page' + target.path, { signal, credentials: 'omit' });
        if (response.headers.get('X-Infinite-PC-Bridge') !== 'frogfind-v1') throw new Error('Bridge unavailable.');
        const type = response.headers.get('X-FrogFind-Type') || 'text/plain';
        if (!/^[\x20-\x7e]{1,140}$/.test(type)) throw new Error('Invalid content type.');
        let body = await readBody(response);
        if (/^text\/html\b/i.test(type)) {
            const html = decoder.decode(body)
                .replace(/https?:\/\/(?:www\.)?frogfind\.com(?=[/?#"'\s<]|$)/gi, `http://${target.guestHost}`);
            body = encoder.encode(html);
        }
        if (!signal.aborted) httpReply(conn, response.status, type, body,
            guestLocation(response.headers.get('X-FrogFind-Location'), target.guestHost));
    } catch {
        if (!signal.aborted) httpReply(conn, 502, 'text/plain', encoder.encode('FrogFind is temporarily unavailable. Try again in a moment.'));
    }
}

export function openFrogFindLan(channel, address, mac) {
    const adapter = {
        bus: { pair: { send() {} } },
        router_ip: address,
        router_mac: mac,
        eth_encoder_buf: create_eth_encoder_buf(),
        dns_method: 'static',
        tcp_conn: Object.create(null),
        receive: frame => channel.postMessage(frame),
        resolve_dns: name => hosts.has(name) ? address : undefined,
        on_tcp_connection(conn) {
            if (Object.keys(adapter.tcp_conn).length >= maxConnections) return;
            const lifetime = new AbortController();
            const expire = setTimeout(() => {
                lifetime.abort();
                if (adapter.tcp_conn[conn.tuple] === conn) conn.release();
            }, 24000);
            conn.on('close', () => {
                lifetime.abort();
                clearTimeout(expire);
            });
            let bytes = 0;
            let request = '';
            let started = false;
            conn.on('data', data => {
                if (started) return;
                bytes += data.length;
                if (bytes > maxRequest) {
                    started = true;
                    httpReply(conn, 400, 'text/plain', encoder.encode('Request too long.'));
                    return;
                }
                request += decoder.decode(data);
                const end = request.indexOf('\r\n\r\n');
                if (end < 0 && !/^GET \S+\r\n$/.test(request)) return;
                started = true;
                loadPage(conn, end < 0 ? request : request.slice(0, end), lifetime.signal);
            });
            conn.accept();
        },
    };

    return function handle(frame) {
        if (!(frame instanceof Uint8Array) || frame.length < 42 || frame.length > 1518
            || !mac.every((byte, i) => frame[i] === byte) || frame[12] !== 8 || frame[13] !== 0
            || (frame[14] >> 4) !== 4 || !address.every((byte, i) => frame[30 + i] === byte)) return;
        const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
        const start = 14 + 4 * (frame[14] & 15);
        const end = 14 + view.getUint16(16);
        if (start < 34 || end > frame.length || end < start + 8 || view.getUint16(20) & 0x3fff) return;
        const port = view.getUint16(start + 2);
        const dns = frame[23] === 17 && port === 53 && end >= start + 20;
        const tcp = frame[23] === 6 && port === 80 && end >= start + 20
            && frame[start + 12] >> 4 >= 5 && start + 4 * (frame[start + 12] >> 4) <= end;
        if (dns || tcp) {
            try { handle_fake_networking(frame, adapter); }
            catch { /* Ignore malformed frames on the shared guest LAN. */ }
        }
    };
}
