// ABOUTME: Playwright config for the site: the Astro build served the way Cloudflare Pages serves it
// ABOUTME: (wrangler pages dev: clean addresses, the 404 page, public/_headers), in Chromium at 1440 × 900.
import { defineConfig } from '@playwright/test';

const PORT = 8813;

export default defineConfig({
	testDir: './tests/e2e',
	timeout: 60_000,
	fullyParallel: true,
	reporter: 'list',
	use: {
		baseURL: `http://127.0.0.1:${PORT}`,
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1,
	},
	webServer: {
		command: `astro build && wrangler pages dev dist --port ${PORT} --ip 127.0.0.1 --log-level error`,
		url: `http://127.0.0.1:${PORT}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
	},
	projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
