// ABOUTME: Draws a 1200 × 630 share image for each page from the built site: the logo, the page's own headline in
// ABOUTME: Instrument Sans and the address. Run `pnpm run share`; it writes public/og.png, public/og/ and the manifest.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const out = join(root, 'public', 'og');
const manifestFile = join(root, 'src', 'catalog', 'shareImages.json');
const SITE = 'https://coolbeans.tools';

const inline = async (path, type) =>
	`data:${type};base64,${(await readFile(path)).toString('base64')}`;
const sans = await inline(
	join(root, 'public', 'fonts', 'instrument-sans-latin-wght-normal.woff2'),
	'font/woff2',
);
const mono = await inline(
	join(root, 'public', 'fonts', 'ibm-plex-mono-latin-500-normal.woff2'),
	'font/woff2',
);
const logo = await inline(join(root, 'public', 'cool-beans-icon.png'), 'image/png');
const escapeHtml = (text) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The site's white, ink and lime, with the page's headline as the only thing said. The fonts are the
// site's own files, so every machine draws the same image.
const template = (headline) => `<!doctype html><html lang="en"><meta charset="utf-8"><style>
  @font-face{font-family:'Instrument Sans';src:url('${sans}');font-weight:400 700}
  @font-face{font-family:'IBM Plex Mono';src:url('${mono}');font-weight:500}
  *{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{background:#fff;color:#1a1a19;font-family:'Instrument Sans',sans-serif}
  main{position:relative;display:flex;flex-direction:column;height:630px;padding:64px 72px 58px}
  .glow{position:absolute;right:-140px;top:-160px;width:560px;height:560px;border-radius:50%;opacity:.55;filter:blur(70px);
    background:conic-gradient(from 200deg at 62% 38%,#c8ff4d 0deg,#8fe6a6 70deg,#46c9c2 150deg,#cdd94f 240deg,#e8c25a 300deg,#c8ff4d 360deg)}
  .brand{position:relative;display:flex;align-items:center;gap:14px;font-size:26px;font-weight:600;letter-spacing:-.02em}
  .brand img{width:46px;height:46px;border-radius:11px}
  .box{position:relative;flex:1;display:flex;align-items:center}
  h1{margin:0;max-width:1010px;font-size:84px;line-height:1.04;letter-spacing:-.035em;font-weight:600;text-wrap:balance;white-space:pre-line}
  .rule{position:relative;height:8px;width:96px;border-radius:4px;background:#c8ff4d;box-shadow:0 0 0 1px #b4ee38;margin-bottom:22px}
  .site{position:relative;font-family:'IBM Plex Mono',monospace;font-size:22px;font-weight:500;color:#3f6b12}
</style><main><div class="glow"></div><div class="brand"><img src="${logo}" alt="">Cool Beans</div><div class="box"><h1>${escapeHtml(headline)}</h1></div><div class="rule"></div><div class="site">coolbeans.tools</div></main></html>`;

/* Shrinks the headline until it fits its box in at most three lines, so a long one wraps inside the image. */
function fitHeadline() {
	const h1 = document.querySelector('h1');
	const box = document.querySelector('.box');
	let size = 84;
	const lines = () => Math.round(h1.getBoundingClientRect().height / (size * 1.04));
	while (
		size > 44 &&
		(lines() > 3 || h1.getBoundingClientRect().height > box.getBoundingClientRect().height - 24)
	) {
		size -= 2;
		h1.style.fontSize = `${size}px`;
	}
	return { size, lines: lines() };
}

// These pages share the brand card, /og.png, which carries the home page's headline: the home page itself and the
// legal pages, which are rarely passed around. Every other page in the sitemap gets an image of its own.
const BRAND_CARD = ['/', '/privacy', '/imprint'];
const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8').catch(() => {
	throw new Error('No built site in dist/. Run `pnpm run share`, which builds first.');
});
const paths = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(
	(match) => match[1].slice(SITE.length) || '/',
);

const browser = await chromium.launch();
try {
	const page = await browser.newPage({
		viewport: { width: 1200, height: 630 },
		deviceScaleFactor: 1,
	});
	const draw = async (path) => {
		const file = path === '/' ? 'index.html' : `${path}.html`;
		const html = await readFile(join(dist, file), 'utf8');
		const headline = await page.evaluate((source) => {
			const doc = new DOMParser().parseFromString(source, 'text/html');
			const h1 = doc.querySelector('h1');
			// A line break in a headline stays one in the image.
			for (const br of h1?.querySelectorAll('br') ?? []) br.replaceWith('\n');
			return (
				h1?.textContent
					?.split('\n')
					.map((line) => line.replace(/\s+/g, ' ').trim())
					.filter(Boolean)
					.join('\n') ?? ''
			);
		}, html);
		if (!headline) throw new Error(`${path} has no h1 to put on its share image`);
		await page.setContent(template(headline));
		await page.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all([...document.images].map((image) => image.decode()));
		});
		const fit = await page.evaluate(fitHeadline);
		return { headline, fit, png: await page.screenshot({ type: 'png' }) };
	};

	await rm(out, { recursive: true, force: true });
	const card = await draw('/');
	await writeFile(join(root, 'public', 'og.png'), card.png);
	console.log(`/og.png  ${card.fit.size}px  ${card.headline}`);

	const manifest = {};
	for (const path of paths.filter((candidate) => !BRAND_CARD.includes(candidate))) {
		const { headline, fit, png } = await draw(path);
		const image = `/og${path}.png`;
		const file = join(root, 'public', image);
		await mkdir(dirname(file), { recursive: true });
		await writeFile(file, png);
		manifest[path] = { image, headline };
		console.log(
			`${image}  ${fit.size}px, ${fit.lines} line${fit.lines === 1 ? '' : 's'}  ${headline}`,
		);
	}
	await writeFile(manifestFile, `${JSON.stringify(manifest, null, '\t')}\n`);
	console.log(`${Object.keys(manifest).length} share images written to public/og/`);
} finally {
	await browser.close();
}
