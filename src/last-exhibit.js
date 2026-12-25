const key = 'infinite-pc-last-exhibit';

export function lastExhibit() {
    try {
        return sessionStorage.getItem(key);
    } catch {
        return null;
    }
}

export function rememberExhibit(id) {
    try {
        sessionStorage.setItem(key, id);
    } catch {
        // The timeline opens at its default machine when storage is restricted.
    }
}
