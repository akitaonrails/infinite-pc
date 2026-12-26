import { periods } from '../periods.js';

// One room per entry in periods.js, in the same order.
export const rooms = [
    { accent: '#f0892f', label: '#ff9d45', wall: { base: '#c8672c', dark: '#a34d1e', light: '#e0894a' } },
    { accent: '#17b39e', label: '#2fd0b8', wall: { base: '#2b8576', dark: '#1f6a5f', light: '#48a08c' } },
    { accent: '#f2557b', label: '#ff7694', wall: { base: '#c24a63', dark: '#a33a52', light: '#d86a7e' } },
    { accent: '#4d8cff', label: '#7dabff', wall: { base: '#3a63ab', dark: '#2d4f8e', light: '#567fc4' } },
];

const poster = (motif, title, subtitle, background, primary, secondary, framed = false) =>
    ({ motif, title, subtitle, background, primary, secondary, framed });

// The computer on the desk, the view outside, and the poster for each exhibit. `released` is [month, day] when the date is known.
const looks = {
    'pcdos-100': {
        build: 'ibmPc', computer: 'IBM PC 5150',
        outside: 'sunset', released: [8, 12],
        poster: poster('rocket', 'ORBIT', 'mission 1981', '#15204f', '#ff5a36', '#ffd23e'),
    },
    'pcdos-200': {
        build: 'ibmPc', computer: 'IBM PC XT 5160', options: { hardDisk: true },
        outside: 'day', released: [3, 8],
        poster: poster('sunset', 'SOUTH COAST', 'endless summer', '#ff5a7a', '#ffd23e', '#5b1f8a'),
    },
    'msdos-4-beta': {
        build: 'compaqPortable', computer: 'Compaq Portable',
        outside: 'night',
        poster: poster('tape', 'SYNTH', 'live, 1984', '#101114', '#ff3d8b', '#29d3e8'),
    },
    gem: {
        build: 'amstrad', computer: 'Amstrad PC1512',
        outside: 'day',
        poster: poster('shapes', 'GEOMETRY', 'graphic arts fair', '#fdf6e4', '#1f8fe0', '#ff7a1a'),
    },
    'win-101': {
        build: 'ibmAt', computer: 'IBM PC AT 5170',
        outside: 'rain', released: [11, 20],
        poster: poster('grid', 'MICRO EXPO', 'computer fair', '#fff3d1', '#e8315a', '#1f49c8'),
    },
    'win-203': {
        build: 'ps2Desktop', computer: 'IBM PS/2 Model 50',
        outside: 'sunset', released: [12, 9],
        poster: poster('robot', 'ROBOT 87', 'midnight show', '#ffc928', '#d92b2b', '#16233f'),
    },
    'msdos-330': {
        build: 'deskpro386', computer: 'Compaq Deskpro 386',
        outside: 'day',
        poster: poster('rocket', 'APOGEE', 'space week', '#3a1457', '#29d3e8', '#ffd23e'),
    },
    'os2-debugger': {
        build: 'ps2Tower', computer: 'IBM PS/2 Model 80',
        outside: 'night',
        poster: poster('grid', 'SYSTEM', 'developer days', '#0f1b3d', '#39a8ff', '#ff3d8b'),
    },
    'win-30': {
        build: 'deskpro386s', computer: 'Compaq Deskpro 386s',
        outside: 'day', released: [5, 22],
        poster: poster('shapes', 'FORM', 'design show 1990', '#fdf6e4', '#ee4570', '#1f8fe0'),
    },
    'os2-13': {
        build: 'ps2Desktop', computer: 'IBM PS/2 Model 70', options: { fullWidthVents: true },
        outside: 'rain',
        poster: poster('globe', 'SUMMIT', 'business forum', '#e9e2cf', '#1f49c8', '#c8321f', true),
    },
    'win-31': {
        build: 'gatewayDesktop', computer: 'Gateway 2000 4DX2-66V',
        outside: 'day', released: [4, 6],
        poster: poster('shapes', 'RHYTHM', 'dance festival 92', '#ffd01f', '#7a2fd0', '#ee4570'),
    },
    geos: {
        build: 'legend', computer: 'Packard Bell Legend',
        outside: 'sunset',
        poster: poster('sunset', 'TWO ISLES', 'ferry daily', '#ff8a4a', '#fff0b8', '#134a5a'),
    },
    'winnt-31': {
        build: 'proLiant', computer: 'Compaq ProLiant 2000',
        outside: 'night', released: [7, 27],
        poster: poster('sunset', 'HIGH PEAK', '1993 traverse', '#23356e', '#ffe9a8', '#0e1838', true),
    },
    'chicago-58s': {
        build: 'dimensionDesktop', computer: 'Dell Dimension',
        outside: 'rain',
        poster: poster('sign', 'TOP SECRET', 'beta testers only', '#f2f4f8', '#e8315a', '#141414'),
    },
    '386bsd-10': {
        build: 'clone', computer: 'Home-built 386', options: { mhz: '33' },
        outside: 'rain',
        poster: poster('tape', 'GARAGE', 'demo tape, 1994', '#e9e2cf', '#c8321f', '#1c1c1c'),
    },
    'msdos-622': {
        build: 'presarioCds', computer: 'Compaq Presario CDS 524',
        outside: 'night',
        poster: poster('robot', 'ARCADE', 'open till late', '#101114', '#5dc04a', '#ffd23e'),
    },
    'os2-warp3': {
        build: 'aptiva', computer: 'IBM Aptiva',
        outside: 'day',
        poster: poster('rocket', 'WARP', 'the voyage home', '#0b1230', '#4d8cff', '#ff7a1a'),
    },
    win95: {
        build: 'gatewayTower', computer: 'Gateway 2000 P5-133', options: { height: 4.9 },
        outside: 'day',
        released: [8, 24],
        poster: poster('globe', 'THE NET', 'get online in 1995', '#0c2a6b', '#39d0ff', '#ffd23e'),
    },
    'os2-warp4': {
        build: 'aptivaS', computer: 'IBM Aptiva S',
        outside: 'sunset',
        poster: poster('disc', 'MERLIN', 'magic on ice', '#2a1457', '#c9b8ff', '#ffd23e'),
    },
    'winnt-40': {
        build: 'optiPlex', computer: 'Dell OptiPlex GXpro',
        outside: 'rain',
        poster: poster('grid', 'UPTIME', '99.9 percent', '#e6ecf2', '#1f3b6b', '#e8315a', true),
    },
    'redhat-42': {
        build: 'clone', computer: 'Home-built Pentium', options: { mhz: '90', cdDrive: true },
        outside: 'night',
        poster: poster('robot', 'HACK NIGHT', 'bring your own PC', '#1c1c1c', '#e02c2c', '#f2f2f2'),
    },
    'solaris-26': {
        build: 'ultra1', computer: 'Sun Ultra 1',
        outside: 'sunset',
        poster: poster('sunset', 'SOLSTICE', 'open-air concert', '#6b2a8a', '#ffb02e', '#1a1038'),
    },
    'mandrake-61': {
        build: 'gatewayTower', computer: 'Gateway G6-400', options: { height: 4.3, speakers: true },
        outside: 'day',
        poster: poster('shapes', 'ABRACADABRA', 'magic show', '#fff0f4', '#7a2fd0', '#ffb800'),
    },
    win98se: {
        build: 'dimensionTower', computer: 'Dell Dimension XPS',
        outside: 'sunset',
        poster: poster('disc', 'CLUB 99', 'only the hits', '#121212', '#b6ff3a', '#ff4fa0'),
    },
    winme: {
        build: 'presario5000', computer: 'Compaq Presario 5000',
        outside: 'sunset', released: [9, 14],
        poster: poster('disc', 'MP3 MIX', 'burned at home', '#dff1ff', '#2b6cf0', '#ff7a1a', true),
    },
    win2000: {
        build: 'deskproEn', computer: 'Compaq Deskpro EN',
        outside: 'day', released: [2, 17],
        poster: poster('globe', 'YEAR 2000', 'the bug never came', '#f2f4f8', '#1f49c8', '#e8315a', true),
    },
    'freebsd-351': {
        build: 'rack', computer: 'Compaq ProLiant rack',
        outside: 'night',
        poster: poster('sign', 'KEEP IT ON', 'yes, this server', '#ffd400', '#141414', '#141414', true),
    },
};

const fallback = {
    build: 'legend', outside: 'day',
    poster: poster('globe', 'ARCHIVE', 'open every day', '#0c2a6b', '#39d0ff', '#ffd23e'),
};

export function furnish(exhibit) {
    const era = periods.findIndex(({ start, end }) => exhibit.year >= start && exhibit.year <= end);
    return { ...exhibit, era, look: { options: {}, computer: exhibit.machine, ...(looks[exhibit.id] || fallback) } };
}

// The catalog lists exhibits of the same year in release order, and the sort keeps it.
export function furnishTimeline(catalog) {
    return catalog.map(furnish).toSorted((a, b) => a.year - b.year);
}
