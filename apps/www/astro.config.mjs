// ABOUTME: Astro config for the Cool Beans marketing site — static output, Tailwind 4 via Vite.
// ABOUTME: Deploys as plain static files; no server runtime, no islands until something needs one.

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
	site: 'https://coolbeans.tools',
	output: 'static',
	// One address per page, without a trailing slash: /docs/quickstart is a file, so Cloudflare
	// Pages answers it directly and the canonical link, the sitemap and every internal link agree.
	trailingSlash: 'never',
	build: { format: 'file' },
	// Nothing is inlined into the HTML: every script stays a file of its own, so the
	// Content-Security-Policy in public/_headers runs no inline script.
	vite: {
		plugins: [tailwindcss()],
		build: { assetsInlineLimit: 0 },
	},
});
