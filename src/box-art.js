// Covers live with the private runtime. A title without one gets a printed box in its media's colors.
const coverIndex = '/runtime/boxart/covers-v3.json';
const boxColors = ['#1f5f8b', '#a63d2f', '#2f6b4f', '#5b3f8c', '#b0692a', '#1d6d74', '#8b2f5b', '#3b4a63'];

export async function loadCovers() {
    const covers = await fetch(coverIndex).then(response => response.ok ? response.json() : {}).catch(() => ({}));
    return new Map(Object.entries(covers).filter(([, file]) => /^[a-z0-9][a-z0-9.-]*\.webp$/.test(file)));
}

export function coverUrl(covers, source) {
    const file = covers.get(source);
    return file ? `/runtime/boxart/${file}` : '';
}

// Drawings stand in where no photo of the box was found. The file name tells them apart.
export function isRecreated(covers, source) {
    return covers.get(source)?.startsWith('recreated-') ?? false;
}

export function boxColor(source) {
    let hash = 0;
    for (const character of source) hash = (hash * 31 + character.codePointAt(0)) >>> 0;
    return boxColors[hash % boxColors.length];
}
