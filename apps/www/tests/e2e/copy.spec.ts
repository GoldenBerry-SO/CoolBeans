// ABOUTME: A blocked clipboard must leave an exact, selectable copy of the example.
// ABOUTME: Stub the browser API before loading the page. No test uses the system clipboard.
import { expect, type Page, test } from '@playwright/test';

async function open(page: Page, mode: 'denied' | 'missing' | 'ok' | 'wait') {
	await page.addInitScript((mode) => {
		const clipboard =
			mode === 'missing'
				? undefined
				: {
						async writeText(value: string) {
							document.body.dataset.requested = value;
							if (mode === 'denied') throw new DOMException('Denied', 'NotAllowedError');
							if (mode === 'wait')
								await new Promise<void>((done) => {
									window.addEventListener('finish-copy', () => done(), { once: true });
								});
						},
					};
		Object.defineProperty(navigator, 'clipboard', { value: clipboard });
	}, mode);
	await page.goto('/');
	expect(await page.evaluate(() => Object.hasOwn(navigator, 'clipboard'))).toBe(true);
}

test('copy is confirmed only when the clipboard accepts the text', async ({ page }) => {
	await open(page, 'wait');
	const chip = page.locator('[data-copy]').first();
	await chip.click();
	await expect(page.locator('body')).toHaveAttribute(
		'data-requested',
		'const state = await cb.open(licenseKey)',
	);
	expect(await page.locator('[data-toast]').isHidden()).toBe(true);
	await page.evaluate(() => window.dispatchEvent(new Event('finish-copy')));
	await expect(page.locator('[data-toast]')).toBeVisible();
	await expect(page.locator('[data-toast]')).toHaveText('Copied. Cool beans.');
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const mode of ['denied', 'missing'] as const) {
	test(`a manual copy is available if clipboard access is ${mode}`, async ({ page }) => {
		await open(page, mode);
		await page.setViewportSize({ width: 360, height: 720 });
		const button = page.locator('[data-copy]').last();
		await button.press('Enter');
		const dialog = page.getByRole('dialog', { name: 'Copy the text' });
		await expect(dialog).toBeVisible();
		expect(await page.locator('[data-toast]').isHidden()).toBe(true);
		const manual = dialog.getByRole('textbox');
		await expect(manual).toBeFocused();
		await expect(manual).toHaveValue('docker compose up');
		expect(
			await manual.evaluate((e: HTMLTextAreaElement) => [e.selectionStart, e.selectionEnd]),
		).toEqual([0, 'docker compose up'.length]);
		await page.keyboard.press('Escape');
		await expect(button).toBeFocused();

		await page.setViewportSize({ width: 568, height: 320 });
		for (const language of ['swift', 'curl', 'node']) {
			await page.locator(`[data-code-tab=${language}]`).click();
			const text = await page.locator(`[data-code-panel=${language}]`).textContent();
			await page.locator('[data-code-copy]').click();
			await expect(dialog).toBeVisible();
			expect(await manual.inputValue()).toBe(text);
			const close = dialog.getByRole('button', { name: 'Close' });
			await expect(close).toBeInViewport({ ratio: 1 });
			await close.click();
			await expect(dialog).toBeHidden();
		}
	});
}

test('the example is keyboard scrollable and copies the selected language', async ({ page }) => {
	await open(page, 'ok');
	await page.setViewportSize({ width: 390, height: 800 });
	const copy = page.locator('[data-code-copy]');
	await page.locator('[data-code-tab=swift]').click();
	await copy.press('Enter');
	const text = await page.locator('[data-code-panel=swift]').textContent();
	expect(await page.locator('body').getAttribute('data-requested')).toBe(text);
	await expect(page.locator('[data-toast]')).toBeVisible();
	await expect(page.locator('[data-toast]')).toHaveText('Snippet copied.');
	await page.keyboard.press('Tab');
	const panel = page.getByRole('region', { name: 'Code example' });
	await expect(panel).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await expect.poll(() => panel.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
});
