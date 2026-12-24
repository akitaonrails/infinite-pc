export async function preloadRoms(sizes) {
    const roms = await Promise.all(Object.entries(sizes).map(async ([path, size]) => {
        const response = await fetch(new URL(`../roms/${path}`, import.meta.url));
        if (!response.ok) throw new Error(`Could not load PCem firmware ${path} (${response.status}).`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length !== size) throw new Error(`PCem firmware ${path} has the wrong size.`);
        return { path, bytes };
    }));

    return {
        // All published ROMs are already in the virtual filesystem by the time
        // the core probes its machine table. Treat any filesystem miss as final.
        __romMiss: { has: () => true },
        preRun: [({ FS }) => {
            for (const { path, bytes } of roms) {
                const destination = `/pcem/roms/${path}`;
                FS.mkdirTree(destination.slice(0, destination.lastIndexOf('/')));
                FS.writeFile(destination, bytes);
            }
        }],
    };
}
