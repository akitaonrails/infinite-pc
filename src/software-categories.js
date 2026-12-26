// Products by category, keyed by the first part of a title's `source`. Games carry a `gameYear`.
const products = {
    Productivity: ['visicalc', 'wordstar', 'lotus-1-2-3', 'lotus-smartsuite', 'wordperfect', 'microsoft-word',
        'microsoft-excel', 'microsoft-office', 'dbase', 'paradox', 'sidekick', 'encarta', 'os-2-3x', 'geoworks',
        'adobe-acrobat-reader'],
    Development: ['turbo-pascal', 'borland-turbo-c', 'borland-c', 'borland-c-builder', 'clipper', 'foxpro',
        'microsoft-visual-bas', 'microsoft-visual-studio', 'delphi', 'sun-jdk', 'ibm-java', 'visual-cafe', 'jbuilder',
        'microsoft-sql-server', 'norton-editor'],
    'Graphics & media': ['the-print-shop', 'springboard-the-newsroom', 'aldus-pagemaker', 'in-a-vision', 'ad-ps',
        'coreldraw', 'flash', 'director', 'paint-shop-pro', 'fractint', 'winamp'],
    Internet: ['netscape-navigator', 'microsoft-frontpage', 'dreamweaver', 'mirc', 'terminate'],
    Utilities: ['norton-utilities', 'norton-commander', 'norton-backup', 'norton-navigator', 'norton-ghost', 'xtree',
        'xtree-gold', 'qemm', 'pkzip', 'arj', 'rar', 'winzip', '4dos'],
};
const categoryOf = new Map(Object.entries(products).flatMap(([category, names]) => names.map(name => [name, category])));

export const softwareCategories = ['Games', ...Object.keys(products), 'Other'];

export function softwareCategory({ source, gameYear }) {
    return gameYear ? 'Games' : categoryOf.get(source.split('/')[0]) || 'Other';
}
