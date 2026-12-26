import { defineConfig } from 'vite';
import { sitePages } from './src/site-pages.js';

const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
};
export default defineConfig(({ mode }) => ({
    publicDir: mode === 'netlify' ? false : 'public',
    plugins: [sitePages()],
    server: { headers },
    preview: { headers },
}));
