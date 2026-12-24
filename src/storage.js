function openStore() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('infinite-pc', 2);
        request.onupgradeneeded = event => {
            if (!event.oldVersion) request.result.createObjectStore('disks');
            request.result.createObjectStore('floppies', { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function diskStore(key, mode, value, generationKey, generation) {
    const database = await openStore();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction('disks', mode);
            const store = transaction.objectStore('disks');
            let request;
            const access = () => {
                request = mode === 'readonly' ? store.get(key)
                    : value === undefined ? store.delete(key) : store.put(value, key);
            };
            if (generationKey) {
                const current = store.get(generationKey);
                current.onsuccess = () => {
                    if (current.result === generation) access();
                };
            } else access();
            transaction.oncomplete = () => resolve(request?.result);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
}

export async function machineStates(exhibitId, clear = false) {
    const database = await openStore();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction('disks', clear ? 'readwrite' : 'readonly');
            const store = transaction.objectStore('disks');
            const keys = store.getAllKeys();
            let found;
            keys.onsuccess = () => {
                found = keys.result.filter(key => {
                    if (typeof key !== 'string') return false;
                    const [type, machine] = key.split(':', 2);
                    return type.startsWith('v86-session-') && machine === exhibitId;
                });
                if (!clear) return;
                for (const key of found) store.delete(key);
                store.put(crypto.randomUUID(), `checkpoint-generation:${exhibitId}`);
            };
            transaction.oncomplete = () => resolve(found.length > 0);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
}

export async function floppyStore(id, change) {
    const database = await openStore();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction('floppies', change ? 'readwrite' : 'readonly');
            const store = transaction.objectStore('floppies');
            const read = id ? store.get(id) : store.getAll();
            let result;
            read.onsuccess = () => {
                result = read.result;
                if (!change) return;
                result = change(result);
                if (result) store.put(result);
                else store.delete(id);
            };
            transaction.oncomplete = () => resolve(result);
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
