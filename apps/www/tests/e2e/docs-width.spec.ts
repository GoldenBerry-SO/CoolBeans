// ABOUTME: When the docs sidebar appears, the text column gets narrower than it was on a phone.
// ABOUTME: Keep long CLI flags, event names and environment variables inside that column.
import { expect, test } from '@playwright/test';
import { docs } from '../../src/catalog/pages';

test('documentation fits from the phone layout through the desktop sidebar', async ({ page }) => {
	for (const { path } of docs) {
		await page.goto(path);
		await page.evaluate(() => document.fonts.ready);
		for (const width of [390, 767, 768, 834, 1024]) {
			await page.setViewportSize({ width, height: 900 });
			const widths = await page.evaluate(() => {
				const main = document.querySelector('main');
				if (!main) throw new Error('Missing documentation');
				return {
					page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					text: main.scrollWidth - main.clientWidth,
				};
			});
			expect.soft(widths.page, `${path} viewport at ${width}`).toBeLessThanOrEqual(0);
			expect.soft(widths.text, `${path} reading column at ${width}`).toBeLessThanOrEqual(1);
		}
	}
});

test('a narrow tablet still offers every docs page without a permanent sidebar', async ({
	page,
}) => {
	await page.setViewportSize({ width: 768, height: 1024 });
	await page.goto('/docs/cli');
	const menu = page.getByRole('navigation', { name: 'Docs pages' });
	const sidebar = page.getByRole('navigation', { name: 'Docs', exact: true });
	await expect(sidebar).toBeHidden({ timeout: 1500 });
	await page.locator('details[data-menu] > summary', { hasText: 'Docs pages' }).click();
	await expect(menu).toBeVisible();
	await expect(menu.getByRole('link')).toHaveCount(docs.length);
	await menu.locator('a[href="/docs/self-hosting"]').click();
	await expect(page).toHaveURL(/\/docs\/self-hosting$/);
	await page.setViewportSize({ width: 1024, height: 768 });
	await expect(sidebar).toBeVisible();
	await expect(sidebar.getByRole('link')).toHaveCount(docs.length);
	await expect(menu).toBeHidden();
});

test('the Stripe guide keeps the whole checkout step in view on a narrow phone', async ({
	page,
}) => {
	await page.goto('/guides/licence-key-after-stripe-checkout');
	const step = page.locator('#ours li').filter({ hasText: '/v1/purchase/session/' });
	await expect(step).toHaveCount(1);
	await page.evaluate(() => document.fonts.ready);
	for (const width of [320, 360, 390]) {
		await page.setViewportSize({ width, height: 640 });
		const end = await step.evaluate((el) => {
			const p = el.querySelector('p');
			if (!p) throw new Error('Missing instructions');
			return Math.max(
				p.getBoundingClientRect().right,
				p.getBoundingClientRect().left + p.scrollWidth,
			);
		});
		expect.soft(end, `Last line at ${width}`).toBeLessThanOrEqual(width);
	}
});
