// ABOUTME: Links from the docs must still show their destination after both films take up space.
import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

for (const target of ['pricing', 'selfhost', 'faq']) {
	test(`a direct link reaches the ${target} heading`, async ({ page }) => {
		await page.setViewportSize({ width: 667, height: 320 });
		await page.goto(`/#${target}`);
		await page.evaluate(() => document.fonts.ready);
		const heading = page.locator(`#${target} h2`);
		await expect(heading).toBeInViewport({ ratio: 0.9 });
		await expect
			.poll(() => heading.evaluate((el) => el.getBoundingClientRect().top))
			.toBeLessThan(200);
	});
}

test('reduced motion gives each film its final height at the first layout', async ({ page }) => {
	await page.setViewportSize({ width: 1024, height: 390 });
	await page.goto('/#pricing');
	const films = page.locator('[data-film]');
	await expect(films).toHaveCount(2);
	for (const film of await films.all()) {
		const errors = await film.evaluate((node) => {
			const stage = node.querySelector('[data-stage]');
			if (!stage) throw new Error('Film missing its stage');
			// A browser can follow a fragment before even a very short transition ends.
			// Read each changed size synchronously, including both sides of the breakpoint.
			return [592, 600, 820, 420].map((width) => {
				node.style.width = `${width}px`;
				const css = getComputedStyle(stage);
				const key = width < 600 ? 'c' : 'w';
				const want =
					((width < 600 ? Math.min(width, 460) : width) *
						Number(css.getPropertyValue(`--${key}h`))) /
					Number(css.getPropertyValue(`--${key}w`));
				return Math.abs(stage.getBoundingClientRect().height - want);
			});
		});
		for (const error of errors) expect.soft(error).toBeLessThan(1);
	}
});

test('a narrow film inside a wide page still uses its compact frame', async ({ page }) => {
	await page.goto('/');
	const films = page.locator('[data-film]');
	await expect(films.first()).toBeVisible();
	for (const film of await films.all()) {
		for (const width of [599, 600]) {
			await film.evaluate((node, size) => {
				node.style.width = `${size}px`;
			}, width);
			const stage = film.locator('[data-stage]');
			await expect(stage).toHaveCSS('width', width < 600 ? '460px' : '600px');
			await expect
				.poll(() =>
					stage.evaluate((node, size) => {
						const style = getComputedStyle(node);
						const box = node.getBoundingClientRect();
						const suffix = size < 600 ? 'c' : 'w';
						const wide = Number(style.getPropertyValue(`--${suffix}w`));
						const high = Number(style.getPropertyValue(`--${suffix}h`));
						return Math.abs(box.height - (box.width * high) / wide);
					}, width),
				)
				.toBeLessThan(1);
		}
	}
});
