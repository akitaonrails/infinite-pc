import catalog from './catalog.json' with { type: 'json' };

export const exhibitPath = exhibit => `/${exhibit.year}/${exhibit.id}`;

// Titles and descriptions for browsers, search engines, and link previews.
export const pages = [
    { path: '/', title: 'Infinite PC — Run classic PC operating systems in your browser', heading: 'Infinite PC',
        description: 'Boot MS-DOS, Windows 3.1, Windows 95, OS/2, Linux and more on emulated PCs in your browser. Travel a timeline from 1981 to 2000.' },
    { path: '/catalog', title: 'Catalog of classic PCs — Infinite PC', heading: 'PC catalog',
        description: 'Every PC in the archive, from PC DOS 1.00 in 1981 to Windows Me in 2000. Pick a machine and boot it in your browser.' },
    { path: '/library', title: 'Classic PC software and games library — Infinite PC', heading: 'Software library',
        description: 'Browse classic DOS, Windows and OS/2 games, office suites, developer tools and utilities, then run them on a period PC in your browser.' },
    { path: '/run', title: 'Custom PC — Infinite PC', heading: 'Custom PC', indexed: false,
        description: 'Boot your own floppy, CD or hard disk image on an emulated PC in your browser.' },
    { path: '/about', title: 'About — Infinite PC', heading: 'About Infinite PC',
        description: 'How Infinite PC runs the operating systems and applications of the IBM-compatible era in a web browser.' },
    ...catalog.map(exhibit => ({
        path: exhibitPath(exhibit), exhibit, heading: `${exhibit.name} (${exhibit.year})`,
        title: `${exhibit.name} (${exhibit.year}) in your browser — Infinite PC`,
        description: `Run ${exhibit.name} in your browser. ${exhibit.description}`,
    })),
];

export const notFound = { title: 'Page not found — Infinite PC', heading: 'Page not found', indexed: false,
    description: 'This page is not in the Infinite PC archive.' };

export function pageTitle(path) {
    return (pages.find(page => page.path === path) || notFound).title;
}
