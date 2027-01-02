// ABOUTME: Keep the server choice visible before the first licence check in each setup guide.
import { expect, test } from '@playwright/test';

for (const [guide, option] of [
	['sdk-swift', 'baseURL'],
	['sdk-typescript', 'baseUrl'],
	['quickstart', 'baseUrl'],
]) {
	test(`${guide} shows where to send a licence key before opening it`, async ({ page }) => {
		await page.goto(`/docs/${guide}`);
		const text = await page.locator('main').innerText();
		const example = text.indexOf('cb.open(');
		expect(example).toBeGreaterThan(0);
		const before = text.slice(0, example);
		expect(before).toContain('https://app.coolbeans.tools');
		expect(before).toContain(option);
		expect(before).toContain('https://licences.example.com');

		await page.setViewportSize({ width: 768, height: 900 });
		await page.addStyleTag({ content: 'main p code { font-size: 30px !important; }' });
		const address = page.locator('main p').getByText('https://licences.example.com', {
			exact: true,
		});
		const spill = await address.evaluate((code) => {
			const p = code.closest('p');
			if (!p) throw new Error('Missing host instructions');
			return p.scrollWidth - p.clientWidth;
		});
		expect(spill).toBeLessThanOrEqual(1);
	});
}

test('the HTTP guide links to the hosted reference and its definition', async ({ page }) => {
	await page.goto('/docs/http-api');
	for (const resource of ['docs', 'doc']) {
		const link = page.locator(`main a[href="https://app.coolbeans.tools/${resource}"]`);
		await expect(link).toBeVisible();
	}
});

test('tables wrap long identifiers without splitting short labels', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.goto('/docs/cli');
	const table = page.locator('main table').filter({ hasText: 'Required' }).first();
	await expect(table).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	for (const text of ['Required', 'yes']) {
		const lines = await table
			.getByText(text, { exact: true })
			.first()
			.evaluate((cell) => {
				const range = document.createRange();
				range.selectNodeContents(cell);
				return range.getClientRects().length;
			});
		expect(lines).toBe(1);
	}
	expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

	// At tablet widths the sidebar leaves less room than on a large phone.
	await page.setViewportSize({ width: 768, height: 900 });
	expect(
		await page.locator('main').evaluate((el) => el.scrollWidth - el.clientWidth),
	).toBeLessThanOrEqual(1);
});

test('the Stripe Connect table fits a phone without sideways scrolling', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/docs/self-hosting');
	const table = page.locator('main table').filter({ hasText: 'CONNECT_STRIPE_WEBHOOK_SECRET' });
	await expect(table).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
