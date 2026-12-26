const prefix = '/bridge/frogfind';
const origin = 'https://frogfind.com';
const userAgent = 'Mozilla/4.0 (compatible; MSIE 5.5; Windows 95)';
const responseHeaders = {
    'X-Infinite-PC-Bridge': 'frogfind-v1',
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': 'attachment',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
};

// Browsers mark requests from the site's own pages. Crawlers and scripts using the bridge as a proxy do not.
function fromThisSite(request, url) {
    return request.headers.get('Sec-Fetch-Site') === 'same-origin'
        || (request.headers.get('Referer') || '').startsWith(url.origin + '/');
}

export default async function frogFind(request) {
    const url = new URL(request.url);
    if (!fromThisSite(request, url)) return new Response(null, { status: 403 });
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    if (url.pathname === prefix + '/status') return new Response(null, { status: 204, headers: responseHeaders });
    const pagePrefix = prefix + '/page/';
    if (!url.pathname.startsWith(pagePrefix)) return new Response(null, { status: 404 });
    const target = new URL(origin);
    target.pathname = url.pathname.slice(pagePrefix.length - 1);
    target.search = url.search;
    if (target.href.length > 8192) return new Response(null, { status: 414, headers: responseHeaders });
    try {
        const upstream = await fetch(target, {
            headers: { 'User-Agent': userAgent },
            redirect: 'manual',
            signal: AbortSignal.timeout(14000),
        });
        const location = upstream.headers.get('Location');
        const type = upstream.headers.get('Content-Type') || 'text/plain';
        const headers = { ...responseHeaders, 'X-FrogFind-Type': type };
        if (location) headers['X-FrogFind-Location'] = location;
        return new Response(upstream.body, { status: upstream.status, headers });
    } catch {
        return new Response('FrogFind is temporarily unavailable.', {
            status: 502, headers: { ...responseHeaders, 'X-FrogFind-Type': 'text/plain' },
        });
    }
}
