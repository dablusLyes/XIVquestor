import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> }; // avoids pulling in @types/node

// Link previews (Discord, X, …) need the image's full URL. Netlify sets URL to the site's
// address during builds; elsewhere set SITE_URL, or the preview falls back to a relative path.
const siteUrl = (process.env.SITE_URL ?? process.env.URL ?? '').replace(/\/$/, '');

function siteUrlPlugin(): Plugin {
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl),
  };
}

export default defineConfig({
  plugins: [react(), siteUrlPlugin()],
});
