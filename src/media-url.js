// Catalog entries remain relative so the same index works on the NAS and CDN.
const config = await fetch('/site-config.json', { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
const configuredBase = config?.mediaBaseUrl ?? import.meta.env.VITE_MEDIA_BASE_URL;
const base = configuredBase ? new URL(configuredBase) : null;

export function mediaUrl(path) {
    if (!/^\/media\/(?:index(?:-[a-z0-9-]+)?\.json|objects\/[a-z0-9][a-z0-9.-]*)$/.test(path ?? '')) return '';
    return base ? new URL(path.slice(1), base).href : path;
}

export function machineMediaCache(exhibitId) {
    const key = `infinite-pc-media-cache:${exhibitId}`;
    let revision;
    try { revision = localStorage.getItem(key); }
    catch { /* Media can still load when browser storage is restricted. */ }
    return {
        url(path) {
            if (!path || !revision) return path;
            const asset = new URL(path, location.href);
            asset.searchParams.set('pc-media', revision);
            return asset.href;
        },
        refresh() {
            const next = crypto.randomUUID();
            localStorage.setItem(key, next);
            revision = next;
        },
    };
}
