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
