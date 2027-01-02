// ABOUTME: Reach the last menu link on short screens and the product links without scripts.
import { expect, test } from '@playwright/test';

test.describe('native navigation', () => {
	test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });

	test('a menu can’t cover the chosen section when scripts are off', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/');
		const menu = page.locator('header details[data-menu]');
		await menu.locator('summary').click();
		await menu.locator('a[href="/#pricing"]').click();
		await expect(page.locator('#pricing h2')).toBeInViewport();
		await expect(menu.locator('nav')).not.toBeInViewport();
	});

	test('Product opens when scripts are off', async ({ page }) => {
		await page.goto('/docs/sdk-swift');
		const product = page.locator('header').getByText('Product', { exact: true });
		await product.click();
		await expect(page.locator('header nav[aria-label="Main"] a[href="/#selfhost"]')).toBeVisible({
			timeout: 1500,
		});
		await product.click();
		await expect(page.locator('header nav[aria-label="Main"] a[href="/#selfhost"]')).toBeHidden();
	});

	test('all phone links fit inside a scrollable menu in landscape', async ({ page }) => {
		await page.setViewportSize({ width: 667, height: 320 });
		await page.goto('/docs');
		const menu = page.locator('header details[data-menu]');
		await menu.locator('summary').click();
		const last = menu.getByRole('link', { name: 'Sign in' });
		const panel = menu.locator('nav');
		const top = await page.evaluate(() => window.scrollY);
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport({ ratio: 0.99, timeout: 1500 });
		expect(await panel.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
		expect(await page.evaluate(() => window.scrollY)).toBe(top);
	});

	test('Tab keeps the focused label visible with larger text in landscape', async ({ page }) => {
		await page.setViewportSize({ width: 667, height: 320 });
		await page.goto('/docs');
		await page.evaluate(() => {
			document.documentElement.style.fontSize = '200%';
		});
		const menu = page.locator('header details[data-menu]');
		const summary = menu.locator('summary');
		await summary.focus();
		await page.keyboard.press('Enter');
		const panel = menu.locator('nav');
		await expect(panel).toBeVisible();
		const links = await panel.locator('a').all();
		expect(links.length).toBeGreaterThan(0);
		for (const link of links) {
			await page.keyboard.press('Tab');
			// Firefox may focus the scrollable panel before its first link.
			if (await panel.evaluate((node) => node === document.activeElement)) {
				await page.keyboard.press('Tab');
			}
			await expect(link).toBeFocused();
			expect(
				await link.evaluate((node) => {
					const range = document.createRange();
					range.selectNodeContents(node);
					const text = range.getBoundingClientRect();
					const box = node.closest('nav')?.getBoundingClientRect();
					return box && text.top >= box.top && text.bottom <= box.bottom;
				}),
			).toBe(true);
		}
	});

	test('a tablet menu includes all Product destinations', async ({ page }) => {
		await page.setViewportSize({ width: 820, height: 390 });
		await page.goto('/docs');
		const menu = page.locator('header details[data-menu]');
		await menu.locator('summary').click();
		const hrefs = await menu
			.locator('a')
			.evaluateAll((links) => links.map((a) => a.getAttribute('href')));
		expect(hrefs).toEqual(
			expect.arrayContaining(['/#features', '/#integrations', '/docs/offline', '/#selfhost']),
		);
	});

	test('the menu and Start free fit with larger labels', async ({ page }) => {
		await page.goto('/');
		await page.locator('header a, header span, header summary').evaluateAll((labels) => {
			for (const item of labels) item.style.fontSize = '24px';
		});
		for (const width of [320, 375, 420]) {
			await page.setViewportSize({ width, height: 568 });
			const header = page.locator('header');
			await expect(header.getByRole('link', { name: 'Start free' })).toBeInViewport({
				ratio: 0.99,
			});
			await expect(header.locator('[data-menu] summary')).toBeInViewport({ ratio: 0.99 });
		}
	});

	test('the header and contact links fit when text is enlarged', async ({ page }) => {
		await page.goto('/docs/sdk-swift');
		await page.evaluate(() => {
			document.documentElement.style.fontSize = '200%';
		});
		for (const width of [320, 768, 1024]) {
			await page.setViewportSize({ width, height: 844 });
			const spill = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			);
			expect.soft(spill, `${width}px`).toBeLessThanOrEqual(1);
		}
	});
});

test('Start free fits at tablet width with smaller default text', async ({ page, browserName }) => {
	test.skip(browserName !== 'chromium', 'Browser font settings use the Chrome DevTools protocol.');
	const session = await page.context().newCDPSession(page);
	await session.send('Page.setFontSizes', { fontSizes: { standard: 12 } });
	await page.setViewportSize({ width: 780, height: 420 });
	await page.goto('/docs/sdk-swift');
	await expect(page.locator('html')).toHaveCSS('font-size', '12px');
	const start = page.locator('header').getByRole('link', { name: 'Start free' });
	await expect(start).toBeInViewport({ ratio: 0.99, timeout: 1500 });
});

test('a late script keeps a native jump clear of the menu', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	let release!: () => void;
	const paused = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route('**/_astro/*.js', async (route) => {
		await paused;
		await route.continue();
	});
	const header = page.locator('header');
	const item = header.locator('nav[aria-label="Main"] a[href="/#selfhost"]');
	try {
		await page.goto('/', { waitUntil: 'commit' });
		await header.getByText('Product', { exact: true }).click();
		await item.click();
		await expect(page.locator('#selfhost h2')).toBeInViewport();
	} finally {
		release();
	}
	await page.waitForLoadState('load');
	await expect(item).not.toBeInViewport({ timeout: 1500 });
	await expect(page.locator('#selfhost h2')).toBeInViewport();
	const offset = await page.evaluate(() => window.scrollY);
	await page.keyboard.press('Escape');
	await expect(header).toHaveCSS('position', 'sticky');
	await expect(header.getByText('Product', { exact: true })).toBeFocused();
	expect(await page.evaluate(() => window.scrollY)).toBe(offset);
	await expect(page.locator('#selfhost h2')).toBeInViewport();
});

test('Escape closes Product after focus leaves the menu', async ({ page }) => {
	await page.goto('/docs/sdk-swift');
	const product = page.locator('header').getByText('Product', { exact: true });
	await product.click();
	await product.evaluate((node) => node.blur());
	await expect(product).not.toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.locator('header nav[aria-label="Main"] a[href="/#selfhost"]')).toBeHidden({
		timeout: 1500,
	});
	await expect(product).toBeFocused();
});

test('Escape returns focus to Product', async ({ page }) => {
	await page.goto('/docs/sdk-swift');
	const product = page.locator('header').getByText('Product', { exact: true });
	await product.click();
	await page.locator('header nav[aria-label="Main"] a[href="/#selfhost"]').focus();
	await page.keyboard.press('Escape');
	await expect(product).toBeFocused({ timeout: 1500 });
	await expect(page.locator('header nav[aria-label="Main"] a[href="/#selfhost"]')).toBeHidden();
});
