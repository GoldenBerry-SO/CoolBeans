// ABOUTME: What search engines, shared links and visitors get from every public page: one headline, a title and
// ABOUTME: description that fit a result, one address, structured data that matches the page, a sitemap, a share
// ABOUTME: image, a footer that lists everything, security headers, a phone menu and films that behave.
import { expect, type Page, test } from '@playwright/test';
import { alternatives, features } from '../../src/catalog/alternatives';
import { company } from '../../src/catalog/company';
import { homeQuestions, topics } from '../../src/catalog/faq';
import { guides } from '../../src/catalog/guides';
import { docs, pages } from '../../src/catalog/pages';
import { buyingFacts, pricing } from '../../src/catalog/pricing';
import shareImages from '../../src/catalog/shareImages.json' with { type: 'json' };
import { CLOUD, SITE } from '../../src/catalog/site';

// biome-ignore lint/suspicious/noExplicitAny: structured data is read as loose JSON and asserted on field by field
type Entry = Record<string, any>;

/** Every structured data entry on the page, with an @graph flattened into its entries. */
async function structuredData(page: Page): Promise<Entry[]> {
	const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
	return blocks.flatMap((text) => {
		const data = JSON.parse(text) as Entry;
		expect(data['@context']).toBe('https://schema.org');
		return data['@graph'] ?? [data];
	});
}
const ofType = (entries: Entry[], type: string) =>
	entries.filter((entry) => entry['@type'] === type);
const clean = (text: string) => text.replace(/\s+/g, ' ').trim();
const hrefs = (page: Page, selector: string) =>
	page.locator(selector).evaluateAll((links) => links.map((link) => link.getAttribute('href')));

test('every public page has one headline and its own title, description and address', async ({
	page,
}) => {
	test.setTimeout(120_000);
	for (const entry of pages) {
		const response = await page.goto(entry.path);
		expect(response?.status(), entry.path).toBe(200);
		// Nothing redirected on the way: the registry's form of the address is the one served.
		expect(new URL(page.url()).pathname, entry.path).toBe(entry.path);
		await expect(page.locator('h1'), entry.path).toHaveCount(1);
		await expect(page.locator('main'), entry.path).toHaveCount(1);
		expect(await page.title(), entry.path).toBe(entry.title);
		const description = await page.locator('meta[name="description"]').getAttribute('content');
		expect(description, entry.path).toBe(entry.description);
		for (const selector of ['meta[property="og:description"]', 'meta[name="twitter:description"]'])
			await expect(page.locator(selector)).toHaveAttribute('content', entry.description);
		await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', entry.title);
		const address = `${SITE}${entry.path}`;
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', address);
		await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', address);
		await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
			'content',
			'summary_large_image',
		);
		await expect(page.locator('meta[name="robots"]'), entry.path).toHaveCount(0);
		const data = await structuredData(page);
		if (entry.path !== '/') {
			// Every inner page says where it sits, ending on its own address.
			const [crumbs] = ofType(data, 'BreadcrumbList');
			expect(crumbs, entry.path).toBeDefined();
			expect(crumbs.itemListElement.at(-1).item, entry.path).toBe(address);
			expect(crumbs.itemListElement[0].item).toBe(`${SITE}/`);
		}
	}
});

test('internal links use the one form of each address, so nothing redirects', async ({ page }) => {
	const known = new Set(pages.map((entry) => entry.path));
	for (const path of ['/', '/docs', '/docs/quickstart', '/guides', '/compare/keygen', '/faq']) {
		await page.goto(path);
		for (const href of await hrefs(page, 'a[href^="/"]')) {
			const target = (href as string).split('#')[0];
			if (target.startsWith('/.well-known/')) continue;
			expect(known.has(target), `${path} links to ${href}`).toBe(true);
		}
	}
});

test('the sitemap lists exactly the public pages, and robots.txt points at it', async ({
	request,
}) => {
	const response = await request.get('/sitemap.xml');
	expect(response.headers()['content-type']).toContain('xml');
	const sitemap = await response.text();
	const urls = [
		...sitemap.matchAll(/<url><loc>(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?<\/url>/g),
	];
	expect(urls.map((match) => match[1])).toEqual(pages.map((entry) => `${SITE}${entry.path}`));
	for (const [, location, lastmod] of urls) {
		const entry = pages.find((candidate) => `${SITE}${candidate.path}` === location);
		expect(lastmod, location).toBe(entry?.updated);
	}
	const robots = await request.get('/robots.txt');
	expect(robots.headers()['content-type']).toContain('text/plain');
	expect(await robots.text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test('an unknown address answers 404 with a page that leads back', async ({ page }) => {
	const response = await page.goto('/no-such-page');
	expect(response?.status()).toBe(404);
	await expect(page.locator('h1')).toHaveText('Page not found');
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
	await expect(page.locator('main a[href="/"]')).toBeVisible();
});

test('the home page names the product, the site and its maker for search engines', async ({
	page,
}) => {
	await page.goto('/');
	const graph = await structuredData(page);
	expect(graph.map((entry) => entry['@type'])).toEqual([
		'SoftwareApplication',
		'WebSite',
		'Organization',
	]);
	const [app, site, maker] = graph;
	// The same three offers the pricing table shows.
	expect(app.offers.map((offer: Entry) => [offer.name, offer.price, offer.priceCurrency])).toEqual([
		['Self-host', '0', 'USD'],
		['Cloud Free', '0', 'USD'],
		['Cloud Pro', String(pricing.proYearlyUsd), 'USD'],
	]);
	await expect(page.locator('#pricing')).toContainText(`$${pricing.proYearlyUsd}`);
	await expect(page.locator('#pricing')).toContainText(`${pricing.freeLicences} active licences`);
	expect(site).toMatchObject({ name: 'Cool Beans', url: `${SITE}/` });
	expect(maker.name).toBe(company.name);
	expect(app.publisher['@id']).toBe(maker['@id']);
});

test('the buying facts sit at the top of the home page', async ({ page }) => {
	await page.goto('/');
	const facts = page.locator('[data-buying-facts] li');
	await expect(facts).toHaveText(buyingFacts);
	const box = await page.locator('[data-buying-facts]').boundingBox();
	expect(box && box.y + box.height, 'the facts are on the first screen').toBeLessThan(900);
	// One name for the product, and the claims the page cannot back are gone.
	const text = await page.locator('main').innerText();
	expect(text).not.toMatch(/\d+\s?ms\b/);
	expect(text).not.toMatch(/\bNEW\b/);
	expect(
		text.replace(/new CoolBeans|CoolBeans\(|import \{? ?CoolBeans|CoolBeans\n/g, ''),
	).not.toMatch(/CoolBeans/);
});

test('the questions page shows every answer, and search engines read the same words', async ({
	page,
}) => {
	await page.goto('/faq');
	const shown = topics.flatMap((topic) => topic.questions);
	await expect(page.locator('main h2').filter({ hasNotText: 'Ready to ship' })).toHaveText(
		topics.map((topic) => topic.title),
	);
	for (const entry of shown) {
		await expect(page.locator(`#${entry.id} h3`)).toHaveText(entry.question);
		await expect(page.locator(`#${entry.id}`)).toContainText(entry.answer);
		await expect(page.locator(`#${entry.id}`)).toBeVisible();
	}
	const [faq] = ofType(await structuredData(page), 'FAQPage');
	expect(faq.mainEntity.map((item: Entry) => [item.name, item.acceptedAnswer.text])).toEqual(
		shown.map((entry) => [entry.question, entry.answer]),
	);
});

test('the home page asks only what its sections leave open, and links to the rest', async ({
	page,
}) => {
	await page.goto('/');
	const section = page.locator('#faq');
	await expect(section.locator('h2')).toHaveText('Questions');
	await expect(section.locator('summary')).toHaveText(homeQuestions.map((entry) => entry.question));
	// Native disclosures: the answers are in the page and open without a script.
	await section.locator('summary').first().click();
	await expect(section.locator('details').first()).toContainText(homeQuestions[0].answer);
	await expect(section.getByRole('link', { name: 'All questions' })).toHaveAttribute(
		'href',
		'/faq',
	);
	expect(ofType(await structuredData(page), 'FAQPage')).toHaveLength(0);
});

for (const guide of guides) {
	test(`${guide.path} helps with what the reader already has before it names the product`, async ({
		page,
	}) => {
		await page.goto(guide.path);
		await expect(page.locator('h1')).toHaveText(guide.heading);
		// The ways that need nothing new come first, each with the maker's own page behind it.
		const already = page.locator('#already');
		await expect(already.locator('h3')).toHaveText(guide.already.map((way) => way.title));
		const sources = await hrefs(page, '#already a[data-source]');
		expect(sources).toEqual(guide.already.map((way) => way.source.href));
		for (const way of guide.already)
			for (const step of way.steps) await expect(already).toContainText(step);
		await expect(already).not.toContainText('Cool Beans');
		expect(
			await already.evaluate((first) =>
				Boolean(
					first.compareDocumentPosition(document.querySelector('#ours') as Element) &
						Node.DOCUMENT_POSITION_FOLLOWING,
				),
			),
		).toBe(true);
		const ours = page.locator('#ours');
		await expect(ours.locator('ol > li h3')).toHaveText(guide.ours.steps.map((step) => step.title));
		await expect(ours.locator(`a[href="${guide.ours.page.href}"]`)).toHaveCount(1);
		await expect(ours.locator('[data-film]')).toHaveCount(guide.ours.film ? 1 : 0);
		await expect(page.locator('main [data-cta]')).toHaveAttribute('href', CLOUD);
		await expect(page.locator('[data-checked]')).toHaveAttribute('datetime', guide.checked);
		const data = await structuredData(page);
		const [article] = ofType(data, 'Article');
		expect(article.headline).toBe(guide.heading);
		expect(article.dateModified).toBe(guide.checked);
		expect(article.publisher.name).toBe(company.name);
		expect((await page.request.get(new URL(article.image).pathname)).status()).toBe(200);
		const [crumbs] = ofType(data, 'BreadcrumbList');
		expect(crumbs.itemListElement.map((item: Entry) => item.item)).toEqual([
			`${SITE}/`,
			`${SITE}/guides`,
			`${SITE}${guide.path}`,
		]);
	});
}

for (const app of alternatives) {
	test(`${app.path} compares feature by feature, says when ${app.name} is the better choice, and cites it`, async ({
		page,
	}) => {
		await page.goto(app.path);
		await expect(page.locator('h1')).toHaveText(app.heading);
		const rows = page.locator('#compare tbody tr');
		await expect(rows).toHaveCount(features.length);
		await expect(rows.locator('th')).toHaveText(features.map((feature) => feature.label));
		await expect(rows.locator('td:nth-of-type(1)')).toHaveText(
			features.map((feature) => feature.ours),
		);
		await expect(rows.locator('td:nth-of-type(2)')).toHaveText(
			features.map((feature) => app.theirs[feature.id]),
		);
		await expect(page.locator('#compare thead th')).toHaveText(['Feature', 'Cool Beans', app.name]);
		await expect(page.locator('#choose li')).toHaveText(app.choose);
		await expect(page.locator('#fit')).toContainText(app.fit);
		// The two cases sit side by side as a pair of panels.
		await expect(page.locator('#verdict > div')).toHaveCount(2);
		await expect(page.locator('#notice')).toHaveCount(app.notice ? 1 : 0);
		expect(await hrefs(page, '#sources a')).toEqual(app.sources.map((source) => source.href));
		await expect(page.locator('[data-checked]')).toHaveAttribute('datetime', app.checked);
		await expect(page.locator('[data-checked]')).toHaveText('11 December 2026');
		const questions = page.locator('#questions');
		await expect(questions.locator('h3')).toHaveText(app.questions.map((item) => item.question));
		const data = await structuredData(page);
		const [faq] = ofType(data, 'FAQPage');
		expect(faq.mainEntity.map((item: Entry) => item.acceptedAnswer.text)).toEqual(
			app.questions.map((item) => item.answer),
		);
		const [crumbs] = ofType(data, 'BreadcrumbList');
		expect(crumbs.itemListElement.map((item: Entry) => item.item)).toEqual([
			`${SITE}/`,
			`${SITE}/compare`,
			`${SITE}${app.path}`,
		]);
		await expect(page.locator('main [data-cta]')).toHaveAttribute('href', CLOUD);
	});
}

test('a card on the guides page or the comparison page opens wherever it is clicked', async ({
	page,
}) => {
	const hubs = [
		{ hub: '/guides', list: '#all', to: guides[0].path },
		{ hub: '/compare', list: '#apps', to: alternatives[0].path },
	];
	for (const { hub, list, to } of hubs) {
		await page.goto(hub);
		// The arrow in the corner moves when the card is hovered: the pointer rests on it first, as a hand would.
		const arrow = await page.locator(`main ${list} li`).first().locator('svg').last().boundingBox();
		if (!arrow) throw new Error(`${hub}: the first card has no arrow`);
		const at = { x: arrow.x + arrow.width / 2, y: arrow.y + arrow.height / 2 };
		await page.mouse.move(at.x, at.y);
		await page.waitForTimeout(300);
		await page.mouse.click(at.x, at.y);
		await expect(page, hub).toHaveURL(new RegExp(`${to}$`));
	}
});

test('the guides page and the comparison page lead to every one of theirs', async ({ page }) => {
	await page.goto('/guides');
	expect(await hrefs(page, 'main #all a')).toEqual(guides.map((guide) => guide.path));
	await page.goto('/compare');
	// One card per product, its name the link to its page.
	await expect(page.locator('main #apps li h2 a')).toHaveText(
		alternatives.map((app) => app.heading),
	);
	expect(await hrefs(page, 'main #apps a')).toEqual(alternatives.map((app) => app.path));
	// One row per product, and the same answers its own page gives.
	const rows = page.locator('main #all tbody tr');
	await expect(rows).toHaveCount(alternatives.length + 1);
	expect(await hrefs(page, 'main #all tbody th a')).toEqual(alternatives.map((app) => app.path));
	for (const app of alternatives) {
		await expect(page.locator(`main #all tr[data-app="${app.id}"] td`).first()).toHaveText(
			app.theirs.price,
		);
	}
});

test('the footer lists every public page, on every kind of page', async ({ page }) => {
	const listed = pages.filter((entry) => entry.path !== '/').map((entry) => entry.path);
	for (const path of ['/', '/faq', '/docs/offline', '/guides', '/compare/keygen', '/nowhere']) {
		await page.goto(path);
		expect(await hrefs(page, 'footer nav a'), path).toEqual(listed);
		await expect(page.locator('footer')).toContainText(`© 2026 ${company.name}`);
	}
});

test('the docs sidebar lists every docs page from the registry and marks the current one', async ({
	page,
}) => {
	await page.goto('/docs/offline');
	expect(await hrefs(page, 'aside nav a')).toEqual(docs.map((entry) => entry.path));
	await expect(page.locator('aside nav a[aria-current="page"]')).toHaveAttribute(
		'href',
		'/docs/offline',
	);
});

test('www sends people to the one address, keeping the page, the query and the place', async ({
	page,
	request,
}) => {
	const html = await (await request.get('/faq')).text();
	await page.route(/coolbeans\.tools/, async (route) => {
		const url = new URL(route.request().url());
		if (route.request().isNavigationRequest())
			return route.fulfill({ contentType: 'text/html', body: html });
		// The page's own scripts and the pieces they share; everything else stays unanswered.
		if (url.pathname.startsWith('/_astro/') && url.pathname.endsWith('.js')) {
			const file = await request.get(url.pathname);
			return route.fulfill({ contentType: 'application/javascript', body: await file.body() });
		}
		return route.abort();
	});
	await page.goto('https://www.coolbeans.tools/faq?from=friend#offline', { waitUntil: 'commit' });
	await expect(page).toHaveURL(`${SITE}/faq?from=friend#offline`);
	// Scripts still on their way when the address changes have nobody left to answer.
	await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('security researchers find a contact that is current', async ({ request }) => {
	const response = await request.get('/.well-known/security.txt');
	expect(response.status()).toBe(200);
	expect(response.headers()['content-type']).toContain('text/plain');
	const text = await response.text();
	expect(text).toContain(`Contact: mailto:${company.email}`);
	expect(text).toContain(`Canonical: ${SITE}/.well-known/security.txt`);
	const expires = /^Expires: (\S+)$/m.exec(text)?.[1];
	expect(new Date(expires as string).getTime()).toBeGreaterThan(Date.now());
});

test('the imprint and the privacy page name the company as the register does', async ({ page }) => {
	await page.goto('/imprint');
	const main = page.locator('main');
	for (const value of [
		company.name,
		company.registryCode,
		company.vatNumber,
		company.boardMember,
		...company.address,
	]) {
		await expect(main).toContainText(value);
	}
	await page.goto('/privacy');
	await expect(page.locator('main')).toContainText(company.name);
	await expect(page.locator('main')).toContainText(company.registryCode);
	await expect(page.locator('main')).toContainText('Andmekaitse Inspektsioon');
});

test('the privacy page names each company that handles the data and where the cloud runs', async ({
	page,
}) => {
	await page.goto('/privacy');
	const main = page.locator('main');
	for (const name of [
		'Hetzner',
		'Helsinki, Finland',
		'Resend',
		'Stripe',
		'Cloudflare R2',
		'jsDelivr',
	]) {
		await expect(main).toContainText(name);
	}
	// The hosted cloud has no PayPal configured, and no document backs a fixed reply time.
	await expect(main).not.toContainText('PayPal');
	await expect(main).not.toContainText('email delivery provider');
	await expect(main).not.toContainText('within 30 days');
});

test('every answer carries the security headers, and the pages satisfy their own policy', async ({
	page,
}) => {
	const violations: string[] = [];
	page.on('console', (message) => {
		if (/Content Security Policy|Refused to/i.test(message.text())) violations.push(message.text());
	});
	page.on('pageerror', (error) => violations.push(error.message));
	for (const path of ['/', '/docs/quickstart', '/guides/licence-key-after-stripe-checkout']) {
		const response = await page.goto(path);
		const headers = response?.headers() ?? {};
		expect(headers['strict-transport-security']).toContain('max-age=');
		expect(headers['x-content-type-options']).toBe('nosniff');
		expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
		expect(headers['x-frame-options']).toBe('DENY');
		const policy = headers['content-security-policy'];
		expect(policy).toContain("script-src 'self'");
		expect(policy).toContain("font-src 'self'");
		expect(policy).toContain("frame-ancestors 'none'");
		expect(policy).not.toMatch(/script-src[^;]*unsafe-inline/);
		// No script is written into the page; structured data is the only inline block.
		const inline = await page
			.locator('script:not([src]):not([type="application/ld+json"])')
			.count();
		expect(inline, path).toBe(0);
		await page.locator('footer').scrollIntoViewIfNeeded();
	}
	expect(violations).toEqual([]);
});

test("the site's type comes from the site, and nothing is asked of another host", async ({
	page,
}) => {
	const elsewhere: string[] = [];
	page.on('request', (request) => {
		if (!request.url().startsWith('http://127.0.0.1')) elsewhere.push(request.url());
	});
	await page.goto('/');
	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		return [
			document.fonts.check('400 20px "Instrument Sans"'),
			document.fonts.check('600 20px "Instrument Sans"'),
			document.fonts.check('400 14px "IBM Plex Mono"'),
		];
	});
	expect(loaded).toEqual([true, true, true]);
	expect(
		await page.evaluate(() => [...document.fonts].some((font) => font.status === 'loaded')),
	).toBe(true);
	await page.locator('footer').scrollIntoViewIfNeeded();
	expect(elsewhere).toEqual([]);
});

test('pages people pass around share an image with their own headline', async ({
	page,
	request,
}) => {
	test.setTimeout(120_000);
	const drawnFor = shareImages as Record<string, { image: string; headline: string }>;
	// Every page that answers a search has one; the home page and the legal pages use the brand card.
	const brandCard = ['/', '/privacy', '/imprint'];
	expect(Object.keys(drawnFor)).toEqual(
		pages.map((entry) => entry.path).filter((path) => !brandCard.includes(path)),
	);
	for (const entry of pages) {
		await page.goto(entry.path);
		const image = await page.locator('meta[property="og:image"]').getAttribute('content');
		await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
			'content',
			image as string,
		);
		const path = new URL(image as string).pathname;
		const drawn = drawnFor[entry.path];
		expect(path, entry.path).toBe(drawn?.image ?? '/og.png');
		const file = await request.get(path);
		expect(file.status(), path).toBe(200);
		expect(file.headers()['content-type']).toContain('image/png');
		const bytes = await file.body();
		expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], path).toEqual([1200, 630]);
		// A changed headline fails here until `pnpm run share` draws the images again.
		if (drawn) expect(drawn.headline, entry.path).toBe(clean(await page.locator('h1').innerText()));
	}
});

test('nothing on the home page moves forever', async ({ page }) => {
	await page.goto('/');
	await page.waitForTimeout(1200);
	const endless = await page.evaluate(() =>
		document
			.getAnimations()
			.filter((animation) => animation.effect?.getComputedTiming().iterations === Infinity)
			.map((animation) => (animation as CSSAnimation).animationName ?? 'script'),
	);
	expect(endless).toEqual([]);
	// The footer's heart stays a heart.
	const strip = page.locator('footer').getByText('Made with');
	const before = await strip.innerText();
	await page.waitForTimeout(2000);
	expect(await strip.innerText()).toBe(before);
});

test.describe('the films', () => {
	const seek = (root: ReturnType<Page['locator']>, time: number) =>
		root.locator('[data-scrub]').evaluate((input: HTMLInputElement, value) => {
			input.value = String(value);
			input.dispatchEvent(new Event('input', { bubbles: true }));
		}, time);
	const shown = (root: ReturnType<Page['locator']>, name: string) =>
		root
			.locator(`[data-f="${name}"]`)
			.evaluate((element) => Number(getComputedStyle(element).opacity));

	test('the issuing film plays once when seen, and the visitor can scrub and pause it', async ({
		page,
	}) => {
		await page.goto('/guides/licence-key-after-stripe-checkout');
		const root = page.locator('[data-film="issue"]');
		await expect(root.locator('[data-stage]')).toHaveAttribute('role', 'img');
		await expect(root.locator('[data-stage]')).toHaveAttribute('aria-label', /issues the key/);
		await root.scrollIntoViewIfNeeded();
		await expect(root).toHaveAttribute('data-state', 'playing');
		await expect(root.locator('[data-play]')).toHaveAccessibleName(/^Pause/);
		await root.locator('[data-play]').click();
		await expect(root).toHaveAttribute('data-state', 'held');
		// Early on there is a payment and no licence yet.
		await seek(root, 700);
		expect(await shown(root, 'pay')).toBeGreaterThan(0.9);
		expect(await shown(root, 'card')).toBe(0);
		expect(await shown(root, 'chip')).toBe(0);
		// Mid-way the key is out and no machine holds a seat.
		await seek(root, 3000);
		expect(await shown(root, 'g5')).toBe(1);
		expect(await shown(root, 'seats0')).toBe(1);
		expect(await shown(root, 'device')).toBe(0);
		// The end is the finished picture: activated, one seat taken, validated.
		await seek(root, 6400);
		await expect(root).toHaveAttribute('data-state', 'done');
		expect(await shown(root, 'device')).toBe(1);
		expect(await shown(root, 'seats0')).toBe(0);
		expect(await shown(root, 'seats1')).toBe(1);
		expect(await shown(root, 'chip')).toBe(1);
		await expect(root.locator('[data-play]')).toHaveAccessibleName(
			'Replay: a key from payment to validated',
		);
		// It played once: left alone, it stays done.
		await page.waitForTimeout(1200);
		await expect(root).toHaveAttribute('data-state', 'done');
	});

	test('the offline film goes from online to a verdict of allow, cached', async ({ page }) => {
		await page.goto('/guides/offline-licence-verification-ed25519');
		const root = page.locator('[data-film="offline"]');
		await root.scrollIntoViewIfNeeded();
		await expect(root).toHaveAttribute('data-state', 'playing');
		await seek(root, 400);
		await expect(root).toHaveAttribute('data-state', 'held');
		expect(await shown(root, 'on')).toBe(1);
		expect(await shown(root, 'off')).toBe(0);
		expect(await shown(root, 'verdict')).toBe(0);
		await seek(root, 6000);
		expect(await shown(root, 'on')).toBe(0);
		expect(await shown(root, 'off')).toBe(1);
		expect(await shown(root, 'ok')).toBe(1);
		expect(await shown(root, 'verdict')).toBe(1);
		await expect(root.locator('[data-f="verdict"]')).toHaveText('decision: allow · reason: cached');
	});

	test('both stand still as their finished pictures when motion is reduced', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');
		for (const [name, piece, text] of [
			['issue', 'chip', 'validated'],
			['offline', 'verdict', 'decision: allow'],
		]) {
			const root = page.locator(`[data-film="${name}"]`);
			await root.scrollIntoViewIfNeeded();
			await expect(root).toHaveAttribute('data-state', 'fresh');
			await expect(root.locator('.film-controls')).toBeHidden();
			await expect(root.locator(`[data-f="${piece}"]`)).toBeVisible();
			await expect(root.locator(`[data-f="${piece}"]`)).toContainText(text);
		}
		expect(await shown(page.locator('[data-film="issue"]'), 'seats0')).toBe(0);
		expect(await shown(page.locator('[data-film="offline"]'), 'on')).toBe(0);
	});

	test('the finished picture is in the page before any script runs', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		await page.goto('/guides/licence-key-after-stripe-checkout');
		const root = page.locator('[data-film="issue"]');
		await expect(root.locator('[data-f="chip"]')).toBeVisible();
		await expect(root.locator('.film-controls')).toBeHidden();
		// The rest of the page reads without scripts too.
		await expect(page.locator('#ours ol > li').first()).toBeVisible();
		await context.close();
	});
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the header opens a menu that reaches every section of the site', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('header nav[aria-label="Main"]')).toBeHidden();
		const menu = page.locator('header details[data-menu]');
		await expect(menu.locator('nav')).toBeHidden();
		await menu.locator('summary').click();
		await expect(menu.locator('nav')).toBeVisible();
		expect(await hrefs(page, 'header details[data-menu] nav a')).toEqual(
			expect.arrayContaining(['/#pricing', '/docs', '/guides', '/compare', '/faq']),
		);
		await menu.getByRole('link', { name: 'Guides' }).click();
		await expect(page).toHaveURL(/\/guides$/);
	});

	test('the docs list their pages behind one disclosure', async ({ page }) => {
		await page.goto('/docs/quickstart');
		await expect(page.locator('aside')).toBeHidden();
		const menu = page.locator('details[data-menu]', { hasText: 'Docs pages' });
		await menu.locator('summary').click();
		expect(await hrefs(page, 'nav[aria-label="Docs pages"] a')).toEqual(
			docs.map((entry) => entry.path),
		);
	});

	test('every page fits the screen, and its links have room to tap', async ({ page }) => {
		test.setTimeout(180_000);
		for (const { path } of pages) {
			expect((await page.goto(path))?.status(), path).toBe(200);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			);
			expect(overflow, path).toBeLessThanOrEqual(0);
			for (const link of await page
				.locator('footer nav a, main a[data-source], #sources a')
				.all()) {
				expect(
					(await link.boundingBox())?.height,
					`${path}: ${await link.innerText()}`,
				).toBeGreaterThanOrEqual(44);
			}
		}
	});
});
