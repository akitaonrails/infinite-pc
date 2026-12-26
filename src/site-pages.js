import catalog from './catalog.json' with { type: 'json' };
import { escapeHtml } from './escape-html.js';
import { exhibitPath, notFound, pages } from './pages.js';
import { software } from './software.js';

export const siteOrigin = 'https://infinitepc.org';

function pageHead({ path, title, description, exhibit, indexed = true }) {
    const url = siteOrigin + path;
    const properties = {
        'og:type': 'website', 'og:site_name': 'Infinite PC', 'og:title': title, 'og:description': description, 'og:url': url,
        'og:image': `${siteOrigin}/assets/social.jpg`, 'og:image:width': '1200', 'og:image:height': '630',
        'og:image:alt': 'A classic PC on a desk in the Infinite PC timeline',
    };
    const data = exhibit ? {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [['Catalog', '/catalog'], [exhibit.name, path]].map(([name, item], index) =>
            ({ '@type': 'ListItem', position: index + 1, name, item: siteOrigin + item })),
    } : path === '/' && { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Infinite PC', url };
    return [
        `<title>${escapeHtml(title)}</title>`,
        `<meta name="description" content="${escapeHtml(description)}">`,
        ...(indexed ? [
            `<link rel="canonical" href="${url}">`,
            ...Object.entries(properties).map(([name, value]) => `<meta property="${name}" content="${escapeHtml(value)}">`),
            '<meta name="twitter:card" content="summary_large_image">',
        ] : ['<meta name="robots" content="noindex">']),
        ...(data ? [`<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`] : []),
    ].join('\n');
}

// The app draws every page, so readers and crawlers without JavaScript get this outline.
function pageOutline({ path, heading, description, exhibit }) {
    let list = [];
    if (path === '/library') list = software.map(item => `<li>${escapeHtml(item.name)}: ${escapeHtml(item.note)}</li>`);
    else if (!exhibit) list = catalog.map(item => `<li><a href="${exhibitPath(item)}">${escapeHtml(item.name)}</a> (${item.year})</li>`);
    return `<noscript><main><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(description)}</p>
${exhibit ? `<p>Machine: ${escapeHtml(exhibit.machine)}. ${escapeHtml(exhibit.note)}</p>\n` : ''}${list.length ? `<ul>${list.join('\n')}</ul>\n` : ''}<p>Infinite PC needs JavaScript to run its machines.</p>
<nav><a href="/">Infinite PC</a> <a href="/catalog">Catalog</a> <a href="/library">Software library</a> <a href="/about">About</a></nav></main></noscript>`;
}

export function renderPage(shell, page) {
    return shell.replace(/<title>.*?<\/title>/s, () => pageHead(page))
        .replace('<div id="app"></div>', app => `${app}\n${pageOutline(page)}`);
}

export function sitemap() {
    const urls = pages.filter(page => page.indexed !== false).map(page => `<url><loc>${siteOrigin}${page.path}</loc></url>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

// Crawlers that collect model training data or build marketing link databases bring no visitors.
const unwantedCrawlers = ['AhrefsBot', 'Amazonbot', 'Applebot-Extended', 'Bytespider', 'CCBot', 'ClaudeBot', 'DataForSeoBot',
    'Diffbot', 'DotBot', 'Google-Extended', 'GPTBot', 'ImagesiftBot', 'meta-externalagent', 'MJ12bot', 'omgili', 'PetalBot',
    'SemrushBot'];

export function robots() {
    return `# Disk images and emulator files are large and hold nothing to index.
User-agent: *
Allow: /runtime/previews/
Disallow: /runtime/
Disallow: /media/
Disallow: /bridge/

${unwantedCrawlers.map(name => `User-agent: ${name}`).join('\n')}
Disallow: /

Sitemap: ${siteOrigin}/sitemap.xml
`;
}

export function sitePages() {
    return {
        name: 'site-pages',
        generateBundle: {
            order: 'post',
            handler(options, bundle) {
                const index = bundle['index.html'];
                const shell = index.source;
                const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
                for (const page of pages) {
                    if (page.path === '/') index.source = renderPage(shell, page);
                    else emit(`${page.path.slice(1)}.html`, renderPage(shell, page));
                }
                emit('404.html', renderPage(shell, notFound));
                emit('sitemap.xml', sitemap());
                emit('robots.txt', robots());
            },
        },
    };
}
