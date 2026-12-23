export const software = [
    { name: 'VisiCalc for IBM PC', families: ['DOS'], years: [1981, 1985], kind: 'Floppy', source: 'visicalc/11', url: 'https://www.pcjs.org/software/pcx86/app/other/visicalc/1981/', note: 'The spreadsheet available when the IBM PC debuted in 1981.' },
    { name: 'WordStar 3.30', families: ['DOS'], years: [1983, 1988], kind: 'Floppy', source: 'wordstar', note: 'A widely used word processor with a distinctive keyboard command set.' },
    { name: 'dBASE II 2.4', families: ['DOS'], years: [1983, 1986], kind: 'Floppy', source: 'dbase/ii', url: 'https://www.pcjs.org/software/pcx86/app/other/dbase2/2.4/', note: 'A programmable database for early IBM PCs, with tutorial and sample files.' },
    { name: 'dBASE III Plus', families: ['DOS'], years: [1986, 1993], kind: 'Floppy', source: 'dbase', note: 'A database and programming environment used by PC businesses.' },
    { name: 'Lotus 1-2-3 1.x', families: ['DOS'], years: [1983, 1990], kind: 'Floppy', source: 'lotus-1-2-3/1x', note: 'The spreadsheet that helped establish the IBM PC in offices.' },
    { name: 'Lotus 1-2-3 Release 2', families: ['DOS'], years: [1983, 1994], kind: 'Floppy', source: 'lotus-1-2-3/2x', url: 'https://archive.org/details/Lotus1-2-3Release2', note: 'The 1985 generation of Lotus’s spreadsheet, with five preserved floppy images.' },
    { name: 'WordPerfect 5.1', families: ['DOS'], years: [1989, 1995], kind: 'Floppy', source: 'wordperfect/5x-dos', note: 'A benchmark for keyboard-driven word processing.' },
    { name: 'Borland Turbo Pascal 5.5', families: ['DOS'], years: [1987, 1995], kind: 'Floppy', source: 'turbo-pascal', note: 'An integrated compiler and editor for DOS.' },
    { name: 'Aldus PageMaker', families: ['Windows'], years: [1987, 1994], kind: 'Floppy', source: 'aldus-pagemaker', note: 'Desktop publishing for the early Windows environment.' },
    { name: 'Microsoft Excel 2.0', families: ['Windows'], years: [1987, 1992], kind: 'Floppy', source: 'microsoft-excel/2x', url: 'https://www.pcjs.org/software/pcx86/app/microsoft/excel/2.0/', note: 'The first Excel for Windows and a showcase for graphical spreadsheets.' },
    { name: 'Micrografx In-A-Vision', families: ['Windows'], years: [1985, 1987], kind: 'Floppy', source: 'in-a-vision/123', note: 'One of the first drawing applications for Windows 1.x.' },
    { name: 'Microsoft Word 2.0c', families: ['Windows'], years: [1992, 1995], kind: 'Floppy', source: 'microsoft-word/2x-windows', note: 'A widely used graphical word processor from the Windows 3.x era.' },
    { name: 'Microsoft Office 4.x', families: ['Windows', 'Windows NT'], years: [1992, 1996], kind: 'Floppy or CD', source: 'microsoft-office/4x', note: 'A representative office suite for Windows 3.x.' },
    { name: 'Microsoft Office 95', families: ['Windows', 'Windows NT'], years: [1995, 1998], kind: 'CD', source: 'microsoft-office/95', note: 'Microsoft’s office suite for the transition to 32-bit Windows.' },
    { name: 'Microsoft Office 97 Professional', families: ['Windows', 'Windows NT'], years: [1997, 2000], kind: 'CD', source: 'microsoft-office/97', note: 'The late-1990s suite that introduced the Office Assistant and bundled Access in the Professional edition.' },
    { name: 'Netscape Navigator', families: ['Windows', 'Windows NT'], years: [1994, 2000], kind: 'Floppy or CD', source: 'netscape-navigator', note: 'A browser for the early public web. Run historical content offline.' },
    { name: 'Adobe Photoshop 5.x', families: ['Windows', 'Windows NT'], years: [1998, 2000], kind: 'CD', source: 'ad-ps/5x', note: 'Image editing from the late-1990s desktop.' },
    { name: 'Lotus SmartSuite for OS/2', families: ['OS/2'], years: [1994, 2001], kind: 'CD', source: 'lotus-smartsuite', note: 'An office suite with a native OS/2 release.' },
    { name: 'IBM Works', families: ['OS/2'], years: [1994, 1996], kind: 'CD', source: 'os-2-3x/os-2-30', note: 'Productivity tools from the Warp BonusPak.' },
    { name: 'GeoWrite and GeoDraw', families: ['Other'], years: [1992, 1992], kind: 'Floppy', source: 'geoworks', note: 'Publish and draw using the applications bundled with Ensemble.' },
    { name: 'FreeDOS packages', families: ['DOS'], years: [2025, 2025], kind: 'Floppy', source: 'freedos-floppy', url: 'https://www.freedos.org/download/', note: 'Editors, tools, and applications from the FreeDOS distribution.' },
];

export function softwareFor(exhibit, titles = software) {
    return titles.filter(item => item.families.includes(exhibit.family)
        && exhibit.year >= item.years[0] && exhibit.year <= item.years[1]);
}
