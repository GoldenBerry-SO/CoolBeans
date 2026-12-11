// ABOUTME: Vitest runs the unit tests in tests/unit: the page registry, the copy rules and the company details.
// ABOUTME: The browser tests in tests/e2e belong to Playwright (playwright.config.ts) and stay out of this run.
import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: { include: ['tests/unit/**/*.test.ts'] },
});
