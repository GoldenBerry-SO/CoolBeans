// ABOUTME: Every public page of the site, listed once: its address, the title and description search results show,
// ABOUTME: and where the footer puts it. The sitemap, the footer, the docs sidebar and the tests all read this list.
import { alternatives } from './alternatives';
import { guides } from './guides';
import { pricing, proPrice } from './pricing';

export type FooterGroup = 'docs' | 'guides' | 'compare' | 'help' | 'company';

export interface PageEntry {
	path: string;
	/** Under 60 characters, saying what the page is. */
	title: string;
	/** At most 155 characters. */
	description: string;
	/** The link text in the footer. */
	label: string;
	group: FooterGroup;
	/** The day the page's facts were last checked, where one is kept. A page without one gives search engines no date. */
	updated?: string;
}

export const footerGroups: { id: FooterGroup; title: string }[] = [
	{ id: 'docs', title: 'Docs' },
	{ id: 'guides', title: 'Guides' },
	{ id: 'compare', title: 'Compare' },
	{ id: 'help', title: 'Help' },
	{ id: 'company', title: 'Company' },
];

export const home: PageEntry = {
	path: '/',
	title: 'Cool Beans: open source licence keys for your software',
	description: `Issue licence keys, track seats and meter usage, wired to Stripe. Free to self-host, cloud free to ${pricing.freeLicences} licences, then ${proPrice} a year flat.`,
	label: 'Home',
	group: 'company',
};

export type DocsSection = 'Start here' | 'Libraries' | 'Selling & events';

export interface DocsEntry {
	path: string;
	/** The page's headline, and its markdown frontmatter title. */
	heading: string;
	/** The page's lead, and its markdown frontmatter description. */
	description: string;
	label: string;
	section: DocsSection;
}

/** The docs, in sidebar order. Each markdown page's frontmatter repeats heading and description; a test holds them equal. */
export const docs: DocsEntry[] = [
	{
		path: '/docs',
		heading: 'What Cool Beans is',
		description:
			'A small open-source service that issues software licence keys, activates them on devices, and tells your app whether a key is still good.',
		label: 'What Cool Beans is',
		section: 'Start here',
	},
	{
		path: '/docs/quickstart',
		heading: 'Quickstart',
		description: 'Issue a key, wire three lines into your app, and see the verdict.',
		label: 'Quickstart',
		section: 'Start here',
	},
	{
		path: '/docs/self-hosting',
		heading: 'Self-hosting',
		description:
			'Run your own Cool Beans with docker compose, plus a reference for every configuration variable.',
		label: 'Self-hosting',
		section: 'Start here',
	},
	{
		path: '/docs/sdk-typescript',
		heading: 'TypeScript SDK',
		description:
			'One open() call for Node, Electron, Tauri and the browser, with offline verification built in.',
		label: 'TypeScript SDK',
		section: 'Libraries',
	},
	{
		path: '/docs/sdk-swift',
		heading: 'Swift SDK',
		description:
			'Licence checks for macOS and iOS apps, with Keychain storage and the same verdict as the TypeScript SDK.',
		label: 'Swift SDK',
		section: 'Libraries',
	},
	{
		path: '/docs/cli',
		heading: 'The beans CLI',
		description: 'Admin over the Cool Beans HTTP API from a terminal, with --json for scripting.',
		label: 'beans CLI',
		section: 'Libraries',
	},
	{
		path: '/docs/http-api',
		heading: 'HTTP API',
		description:
			"The frozen public client contract, for apps in languages we don't ship an SDK for.",
		label: 'HTTP API',
		section: 'Libraries',
	},
	{
		path: '/docs/payments',
		heading: 'Payments',
		description:
			'Prices live in Stripe, a grant maps one price to what the buyer gets, and a webhook turns a payment into a key.',
		label: 'Payments',
		section: 'Selling & events',
	},
	{
		path: '/docs/webhooks',
		heading: 'Outbound webhooks',
		description:
			'Cool Beans calls your server when licence lifecycle events happen, signed and retried.',
		label: 'Outbound webhooks',
		section: 'Selling & events',
	},
	{
		path: '/docs/offline',
		heading: 'Offline verification',
		description:
			'Signed Ed25519 tokens, the grace model, the offline cutoff, and activating a machine that will never reach the network.',
		label: 'Offline & air-gapped',
		section: 'Selling & events',
	},
	{
		path: '/docs/migrate-from-lemonsqueezy',
		heading: 'Migrating from Lemon Squeezy',
		description:
			'Parity routes at /v1/licenses/* mean an app built against the LS License API talks to Cool Beans unchanged. Keys are issued fresh; there is no key import.',
		label: 'Migrate from Lemon Squeezy',
		section: 'Selling & events',
	},
];

export const docsSections: DocsSection[] = ['Start here', 'Libraries', 'Selling & events'];

export const pages: PageEntry[] = [
	home,
	...docs.map(
		({ path, heading, description, label }): PageEntry => ({
			path,
			title: `${heading} · Cool Beans docs`,
			description,
			label,
			group: 'docs',
		}),
	),
	{
		path: '/guides',
		title: 'Guides to licensing software | Cool Beans',
		description:
			'How-to guides for selling software with licence keys: a key after Stripe Checkout, offline checks with Ed25519, a Mac app sold direct, an Electron app.',
		label: 'All guides',
		group: 'guides',
	},
	...guides.map(
		({ path, title, description, label, checked }): PageEntry => ({
			path,
			title,
			description,
			label,
			group: 'guides',
			updated: checked,
		}),
	),
	{
		path: '/compare',
		title: 'Software licensing services compared | Cool Beans',
		description:
			'How Cool Beans compares with Keygen, Lemon Squeezy, Paddle, Gumroad, Cryptlex and LicenseSpring on price, source, self-hosting and offline checks.',
		label: 'All comparisons',
		group: 'compare',
	},
	...alternatives.map(
		({ path, title, description, name, checked }): PageEntry => ({
			path,
			title,
			description,
			label: name,
			group: 'compare',
			updated: checked,
		}),
	),
	{
		path: '/faq',
		title: 'Questions about Cool Beans, answered',
		description:
			'What Cool Beans costs, floating and node-locked licences, how offline checks work, running your own licence server, and which SDKs exist.',
		label: 'Questions',
		group: 'help',
	},
	{
		path: '/privacy',
		title: 'Cool Beans privacy',
		description:
			'What this website and the Cool Beans cloud store, who else handles it, how long it is kept and how to have it removed.',
		label: 'Privacy',
		group: 'company',
	},
	{
		path: '/imprint',
		title: 'Cool Beans imprint',
		description:
			'Who runs coolbeans.tools and how to reach them: GoldenBerry Software OÜ, Tallinn, Estonia.',
		label: 'Imprint',
		group: 'company',
	},
];

export const pageAt = (path: string): PageEntry => {
	const found = pages.find((entry) => entry.path === path);
	if (!found) throw new Error(`${path} is not listed in src/catalog/pages.ts`);
	return found;
};
