// ABOUTME: The sitemap for search engines: every public page from src/catalog/pages.ts, with the day its facts were
// ABOUTME: last checked where the page keeps one. The 404 stays out.
import type { APIRoute } from 'astro';
import { pages } from '../catalog/pages';
import { SITE } from '../catalog/site';

export const GET: APIRoute = () => {
	// Search engines trust a date only while it stays accurate, so a page without a maintained one leaves it out.
	const urls = pages
		.map(
			({ path, updated }) =>
				`  <url><loc>${SITE}${path}</loc>${updated ? `<lastmod>${updated}</lastmod>` : ''}</url>`,
		)
		.join('\n');
	const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
	return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
