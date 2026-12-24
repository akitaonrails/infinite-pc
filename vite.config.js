import { defineConfig } from 'vite';

const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
};
export default defineConfig(({ mode }) => ({
    publicDir: mode === 'netlify' ? false : 'public',
    server: { headers },
    preview: { headers },
}));
