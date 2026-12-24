import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { mediaIndexPaths } from '../src/media-catalog.js';

const [release, site] = process.argv.slice(2);
if (!release || !site) throw new Error('Usage: node scripts/check-catalog-parity.mjs LOCAL_RELEASE NETLIFY_ORIGIN');
const origin = new URL(site);
if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) {
    throw new Error('Use the HTTPS origin of the Netlify production site.');
}

const get = url => fetch(url, { signal: AbortSignal.timeout(12000), cache: 'no-store' });
const config = await get(new URL('/site-config.json', origin));
if (!config.ok) throw new Error(`Could not read the Netlify release settings (HTTP ${config.status}).`);
const { mediaBaseUrl } = await config.json();
const cdn = mediaBaseUrl ? new URL(mediaBaseUrl) : origin;

async function publishedCatalog() {
    for (const path of mediaIndexPaths) {
        const response = await get(new URL(path.slice(1), cdn));
        if (response.ok) {
            const bytes = Buffer.from(await response.arrayBuffer());
            JSON.parse(bytes);
            return { path, bytes };
        }
        if (![403, 404].includes(response.status)) throw new Error(`Cannot verify ${basename(path)} (HTTP ${response.status}).`);
    }
    throw new Error('Netlify has no media catalog.');
}

async function localCatalog() {
    for (const path of mediaIndexPaths) {
        const bytes = await readFile(join(release, path.slice(1))).catch(error => {
            if (error.code !== 'ENOENT') throw error;
        });
        if (bytes) {
            JSON.parse(bytes);
            return { path, bytes };
        }
    }
    throw new Error('The prepared release has no media catalog.');
}

const [published, local] = await Promise.all([publishedCatalog(), localCatalog()]);
if (published.path !== local.path || !published.bytes.equals(local.bytes)) {
    throw new Error(`Catalog mismatch: Netlify uses ${basename(published.path)}, the local release uses ${basename(local.path)}. Stage the same reviewed release before deploying.`);
}
console.log(basename(local.path), createHash('sha256').update(local.bytes).digest('hex'));
