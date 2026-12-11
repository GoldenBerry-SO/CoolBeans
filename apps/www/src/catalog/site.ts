// ABOUTME: The site's one address, the other hosts that answer for it, and the links every page shares.
// ABOUTME: The layout, the sitemap, structured data and the tests read the same values, so they cannot disagree.

export const SITE = 'https://coolbeans.tools';

/** Hosts that also answer for the site; visitors and search engines are sent on to SITE. */
export const OTHER_HOSTS = ['www.coolbeans.tools'];

export const CLOUD = 'https://app.coolbeans.tools';
export const REPO = 'https://github.com/GoldenBerry-SO/coolbeans';

/** JSON-LD text for a script tag, escaped so no value can close the tag. */
export const jsonLd = (data: object) =>
	JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c');

/** A day as readers see it: 11 December 2026. */
export const longDate = (day: string) =>
	new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	});
