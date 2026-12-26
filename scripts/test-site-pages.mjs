import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import frogFind from '../netlify/edge-functions/frogfind.js';
import { pages, pageTitle } from '../src/pages.js';
import { renderPage, robots, sitemap } from '../src/site-pages.js';

const shell = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Every page has its own title, description and canonical address', () => {
    for (const field of ['path', 'title', 'description']) {
        assert.equal(new Set(pages.map(page => page[field])).size, pages.length, field);
    }
    const win95 = renderPage(shell, pages.find(page => page.path === '/1995/win95'));
    assert.match(win95, /<title>Windows 95 \(1995\) in your browser — Infinite PC<\/title>/);
    assert.match(win95, /<link rel="canonical" href="https:\/\/infinitepc\.org\/1995\/win95">/);
    assert.equal(win95.match(/<title>/g).length, 1);
    assert.match(win95, /<div id="app"><\/div>\n<noscript><main><h1>Windows 95/);
    assert.equal(pageTitle('/1995/win95'), 'Windows 95 (1995) in your browser — Infinite PC');
    assert.equal(pageTitle('/nowhere'), 'Page not found — Infinite PC');
});

test('Pages left out of search are not in the sitemap', () => {
    const custom = pages.find(page => page.path === '/run');
    assert.match(renderPage(shell, custom), /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(sitemap(), /\/run</);
    assert.equal(sitemap().match(/<loc>/g).length, pages.length - 1);
});

test('Crawlers are kept off disk images and emulator files', () => {
    const [everyone, unwanted] = robots().split('\n\n');
    for (const path of ['/runtime/', '/media/', '/bridge/']) assert.match(everyone, new RegExp(`Disallow: ${path}\n?`));
    assert.doesNotMatch(everyone, /Disallow: \/\n/);
    assert.match(unwanted, /User-agent: GPTBot\n[^]*Disallow: \/$/);
});

test('The FrogFind bridge serves only pages of this site', async () => {
    const ask = headers => frogFind(new Request('https://infinitepc.org/bridge/frogfind/status', { headers }));
    assert.equal((await ask({})).status, 403);
    assert.equal((await ask({ 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await ask({ 'Sec-Fetch-Site': 'same-origin' })).status, 204);
});
