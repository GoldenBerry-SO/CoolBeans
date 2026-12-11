// ABOUTME: Every question the site answers, written once: the questions page and the home page's short list render
// ABOUTME: from here, and so does the FAQPage data search engines read.
// Each answer is checked against this repository; the source is named beside the topic.
import { pricing, proPrice } from './pricing';

export interface Question {
	id: string;
	question: string;
	/** Plain text: the page shows it and search engines read the same words. */
	answer: string;
	/** One link after the answer, for the page that holds the detail. */
	more?: { href: string; label: string };
}

export interface Topic {
	id: string;
	title: string;
	questions: Question[];
}

// Source: docs/PRD.md §7 and apps/api/src/services/plan-limits.ts.
const price: Topic = {
	id: 'pricing',
	title: 'Price',
	questions: [
		{
			id: 'free',
			question: 'Is Cool Beans free?',
			answer: `Self-hosting is free under the MIT licence, with every feature and no caps. The hosted cloud is free for ${pricing.freeProducts} product and up to ${pricing.freeLicences} active licences, with unlimited validations.`,
		},
		{
			id: 'pro',
			question: 'What does Cloud Pro cost?',
			answer: `${proPrice} a year, flat, for unlimited products and licences. There is no fee per licence, per seat or per sale.`,
		},
		{
			id: 'over-the-cap',
			question: `What happens when I pass ${pricing.freeLicences} licences on the free plan?`,
			answer:
				'Every licence already issued keeps working, and a key bought through a payment webhook is still issued. The cap applies when you create things yourself, and the console asks you to upgrade.',
		},
		{
			id: 'merchant-of-record',
			question: 'Is Cool Beans a merchant of record?',
			answer:
				'You are the seller. Sales run on your own Stripe or PayPal account, the money goes to you, and sales tax stays with you and your payment provider. Cool Beans takes no share of a sale.',
			more: { href: '/docs/payments', label: 'How payments are wired' },
		},
	],
};

// Source: packages/db/src/schema (products, licenses, metrics) and apps/api/src/routes/v1.
const models: Topic = {
	id: 'licences',
	title: 'Licences and seats',
	questions: [
		{
			id: 'floating-vs-node-locked',
			question: 'What is the difference between floating and node-locked licences?',
			answer:
				'A node-locked licence is activated on particular machines, up to a limit you set, and each one keeps its seat until it is deactivated. A floating licence shares its seats: an app holds one through a lease it renews while it runs, and the seat frees itself when the app closes or crashes. Each product is one or the other.',
		},
		{
			id: 'kinds',
			question: 'Which kinds of licence can I sell?',
			answer:
				'Perpetual, subscription and trial. A one-time Stripe price issues a perpetual licence, a recurring price issues a subscription licence that follows the paid period, and a trial is issued from the console or the CLI for a number of days.',
		},
		{
			id: 'metering',
			question: 'Can I charge by usage?',
			answer:
				'Yes. A product can define metrics, the app reports usage against a licence, and each licence has a quota that resets daily or monthly. A request past the quota is refused by the server.',
			more: { href: '/docs/http-api', label: 'The usage endpoints' },
		},
		{
			id: 'lost-machine',
			question: 'What does a customer do when they replace a computer?',
			answer:
				'They open the customer portal with their licence key, see the devices holding seats and free the old one. If the key is lost, the portal sends it again to the address that bought it.',
		},
	],
};

// Source: apps/www/src/pages/docs/offline.md and apps/api/src/config.ts.
const offline: Topic = {
	id: 'offline',
	title: 'Offline',
	questions: [
		{
			id: 'no-network',
			question: 'Does a licensed app work without a network?',
			answer:
				'Yes. Each successful check stores an Ed25519-signed token on the device, and the SDK verifies it locally when the server cannot be reached. A failed request keeps the app unlocked; an explicit revocation or a signed expiry locks it.',
			more: { href: '/docs/offline', label: 'Offline verification' },
		},
		{
			id: 'server-down',
			question: 'What happens to my customers if the licence server is down?',
			answer:
				'They keep working. A timeout, a server error and an unknown answer all resolve to the last good state on the device.',
		},
		{
			id: 'air-gapped',
			question: 'Can I license a machine that never connects to the internet?',
			answer:
				'Yes, for node-locked products. The app shows a device fingerprint, you sign an activation for it in the console, and the customer pastes it into the app. That activation works on that machine only and lasts a year by default.',
		},
	],
};

// Source: docker-compose.yml, apps/www/src/pages/docs/self-hosting.md and LICENSE.
const hosting: Topic = {
	id: 'self-hosting',
	title: 'Self-hosting',
	questions: [
		{
			id: 'self-hosted-licence-server',
			question: 'Can I run my own licence server?',
			answer:
				'Yes. The repository includes a compose file that starts the API, a background worker, PostgreSQL 16 and Redis with docker compose up. It is the same code the hosted cloud runs.',
			more: { href: '/docs/self-hosting', label: 'The self-hosting guide' },
		},
		{
			id: 'self-host-limits',
			question: 'Is the self-hosted version limited?',
			answer:
				'It has every feature and no plan limits. Support for a self-hosted instance is through GitHub issues.',
		},
		{
			id: 'open-source',
			question: 'What licence is the code under?',
			answer:
				'MIT, for the server, the console, the CLI and the TypeScript SDK. You can read it, change it and run it commercially.',
		},
	],
};

// Source: packages/sdk/README.md, apps/www/src/pages/docs/sdk-swift.md and the README's status section.
const building: Topic = {
	id: 'building',
	title: 'Building it in',
	questions: [
		{
			id: 'languages',
			question: 'Which languages have an SDK?',
			answer:
				'TypeScript, for Node, Electron, Tauri and the browser, and Swift, for macOS and iOS. Any other language calls the HTTP API, where the licence key is the only credential.',
			more: { href: '/docs/http-api', label: 'The HTTP API' },
		},
		{
			id: 'npm',
			question: 'Is the SDK on npm?',
			answer:
				'The TypeScript SDK and the CLI run from the repository today, and an npm release is planned. The Swift SDK installs with SwiftPM from its own repository.',
		},
		{
			id: 'payments',
			question: 'Which payment providers issue keys automatically?',
			answer:
				'Stripe and PayPal. A completed payment issues and emails a key, and a full refund, a chargeback or an ended subscription disables it. Sales made anywhere else can issue keys through the admin API.',
		},
		{
			id: 'lemon-squeezy',
			question: 'Can I move an app from Lemon Squeezy?',
			answer:
				'The Lemon Squeezy licence API routes are served at the same paths with the same shapes, so the app changes its base URL. Keys are issued fresh, since existing ones cannot be imported.',
			more: { href: '/compare/lemon-squeezy', label: 'Lemon Squeezy and Cool Beans' },
		},
	],
};

export const topics: Topic[] = [price, models, offline, hosting, building];

const find = (id: string): Question => {
	const found = topics.flatMap((topic) => topic.questions).find((entry) => entry.id === id);
	if (!found) throw new Error(`No question "${id}" in src/catalog/faq.ts`);
	return found;
};

/** What the home page's sections leave open. */
export const homeQuestions: Question[] = [
	'merchant-of-record',
	'over-the-cap',
	'floating-vs-node-locked',
	'server-down',
].map(find);

/** The questions on a page, as FAQPage structured data. */
export const faqPage = (questions: { question: string; answer: string }[]) => ({
	'@type': 'FAQPage',
	mainEntity: questions.map((entry) => ({
		'@type': 'Question',
		name: entry.question,
		acceptedAnswer: { '@type': 'Answer', text: entry.answer },
	})),
});
