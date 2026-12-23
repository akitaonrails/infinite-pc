function openStore() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('infinite-pc', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('disks');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function diskStore(key, mode, value) {
    const database = await openStore();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction('disks', mode);
            const store = transaction.objectStore('disks');
            const request = mode === 'readonly' ? store.get(key)
                : value === undefined ? store.delete(key) : store.put(value, key);
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
}

export function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// v86 0.5.494 uses its upstream player’s IDE path and block-cache state API.
export function ideDisk(emulator, drive = "master") {
    return emulator.v86?.cpu?.devices?.ide?.primary?.[drive]?.buffer;
}
