// ABOUTME: The other ways people issue software licence keys, each compared with Cool Beans feature by feature on a
// ABOUTME: page of its own. Every fact about another product comes from its maker's own pages, listed under `sources`.
// A cell says "Not stated by …" when the maker's pages say nothing either way: that is what was found, and a guess
// would be a claim about somebody else's product. Each page also says when the other product is the better choice.
// Read every source again before changing a cell, and set `checked` to that day. What Cool Beans does is checked
// against this repository: the plan limits, the routes under apps/api and the SDK.
import { pricing, proPrice } from './pricing';

export type FeatureId =
	| 'price'
	| 'source'
	| 'selfhost'
	| 'models'
	| 'seats'
	| 'offline'
	| 'metering'
	| 'payments'
	| 'seller'
	| 'sdks'
	| 'portal';

export interface Feature {
	id: FeatureId;
	label: string;
	/** What Cool Beans does, the same on every comparison page. */
	ours: string;
}

export const features: Feature[] = [
	{
		id: 'price',
		label: 'Price',
		ours: `Free to self-host. Cloud free up to ${pricing.freeLicences} active licences, then ${proPrice} a year flat`,
	},
	{ id: 'source', label: 'Source code', ours: 'Open source under the MIT licence' },
	{
		id: 'selfhost',
		label: 'Self-hosting',
		ours: 'Yes, with docker compose on PostgreSQL and Redis',
	},
	{ id: 'models', label: 'Licence kinds', ours: 'Perpetual, subscription and trial' },
	{
		id: 'seats',
		label: 'Seats',
		ours: 'Node-locked activation limits, or floating seats held by a lease',
	},
	{
		id: 'offline',
		label: 'Offline checks',
		ours: 'Ed25519-signed tokens verified on the device, and activation for air-gapped machines',
	},
	{ id: 'metering', label: 'Usage metering', ours: 'Per-licence counters with quotas' },
	{
		id: 'payments',
		label: 'Payments',
		ours: 'Stripe and PayPal events issue and revoke keys',
	},
	{
		id: 'seller',
		label: 'Merchant of record',
		ours: 'You are the seller, on your own Stripe or PayPal account',
	},
	{ id: 'sdks', label: 'SDKs', ours: 'TypeScript and Swift, and an HTTP API for the rest' },
	{
		id: 'portal',
		label: 'Customer self-service',
		ours: 'A portal where customers free a seat and have keys re-sent',
	},
];

export interface Alternative {
	id: string;
	path: string;
	name: string;
	/** Who makes it, as the "Not stated by" cells name them. */
	maker: string;
	/** Under 60 characters. */
	title: string;
	/** At most 155 characters. */
	description: string;
	heading: string;
	lead: string;
	/** A dated statement from the maker that a buyer should know before choosing. */
	notice?: string;
	theirs: Record<FeatureId, string>;
	/** When the other product is the better choice. */
	choose: string[];
	/** When Cool Beans is. */
	fit: string;
	questions: { question: string; answer: string }[];
	sources: { label: string; href: string }[];
	checked: string;
}

const checked = '2026-12-11';
const unstated = (maker: string) => `Not stated by ${maker}`;

const compared = (
	entry: Omit<Alternative, 'path' | 'title' | 'heading' | 'checked'>,
): Alternative => ({
	...entry,
	path: `/compare/${entry.id}`,
	title: `${entry.name} and Cool Beans compared`,
	heading: `${entry.name} and Cool Beans`,
	checked,
});

export const alternatives: Alternative[] = [
	compared({
		id: 'keygen',
		name: 'Keygen',
		maker: 'Keygen',
		description:
			'Keygen licenses and distributes software, priced by active licensed users. Cool Beans issues keys at one flat price under MIT. Compared, with sources.',
		lead: 'Keygen is a licensing and distribution API with a cloud service and a self-hosted edition. Cool Beans covers the licensing half in a smaller service and wires payments in.',
		theirs: {
			price: 'By active licensed users, with a free Dev tier for 100 of them',
			source: 'Fair Core License; each release becomes Apache 2.0 two years on',
			selfhost: 'Yes: a free Community Edition, and an Enterprise Edition that needs a licence key',
			models: 'Perpetual, timed for trials and subscriptions, and feature licences',
			seats: 'Node-locked and floating',
			offline: 'Signed keys and checked-out licence files, with Ed25519, ECDSA or RSA',
			metering: 'Yes, metered licences',
			payments: 'Integration guides for Stripe, Paddle, FastSpring, Gumroad and Zapier',
			seller: unstated('Keygen'),
			sdks: 'A Go reference SDK, and API examples in eight languages',
			portal: unstated('Keygen'),
		},
		choose: [
			'You want licensing and release distribution together: Keygen serves automatic updates and packages for npm, PyPI and Docker to licensed users.',
			'Your buyers ask for a SOC 2 Type II report, which Keygen states for its cloud.',
			'You need ECDSA P-256 signatures, which Keygen offers for FIPS 140-3 compliance.',
		],
		fit: 'You sell an app or a CLI, take payment through Stripe or PayPal, and want the key issued and emailed by the same service that validates it. The price stays the same as your user count grows, and the MIT licence carries no competing-use clause.',
		questions: [
			{
				question: 'Is Keygen open source?',
				answer:
					'Keygen publishes its source under the Fair Core License, which forbids competing use and turns each release into Apache 2.0 after two years. Cool Beans is MIT from the first day.',
			},
			{
				question: 'Does Cool Beans distribute releases the way Keygen does?',
				answer:
					'Cool Beans issues and validates keys and leaves downloads to you; a product can carry a download address that the customer portal shows. Keygen runs a distribution API with update channels.',
			},
		],
		sources: [
			{ label: 'keygen.sh', href: 'https://keygen.sh/' },
			{ label: 'Keygen pricing', href: 'https://keygen.sh/pricing/' },
			{
				label: 'Keygen licence file',
				href: 'https://github.com/keygen-sh/keygen-api/blob/master/LICENSE.md',
			},
			{ label: 'Keygen self-hosting', href: 'https://keygen.sh/docs/self-hosting/' },
			{
				label: 'Keygen licensing models',
				href: 'https://keygen.sh/docs/choosing-a-licensing-model/',
			},
			{ label: 'Keygen cryptography', href: 'https://keygen.sh/docs/api/cryptography/' },
			{ label: 'Keygen integrations', href: 'https://keygen.sh/integrate/' },
			{ label: 'Keygen API reference', href: 'https://keygen.sh/docs/api/' },
		],
	}),
	compared({
		id: 'lemon-squeezy',
		name: 'Lemon Squeezy',
		maker: 'Lemon Squeezy',
		description:
			'Lemon Squeezy sells software and issues licence keys, and closes on 31 March 2027. How its keys compare with Cool Beans, and what moving involves.',
		lead: 'Lemon Squeezy is a checkout that also issues licence keys. Cool Beans is the licence service alone, and it answers the same three licence API calls at the same paths.',
		notice:
			'Lemon Squeezy states that it is no longer accepting new sign-ups and will stop processing payments on 31 March 2027. Its migration guide says the successor it names, Stripe Managed Payments, does not deliver licence keys.',
		theirs: {
			price: '5% + 50¢ per transaction',
			source: unstated('Lemon Squeezy'),
			selfhost: unstated('Lemon Squeezy'),
			models: 'Keys with a set licence length; subscription keys stay active with the subscription',
			seats: 'An activation limit per product',
			offline: unstated('Lemon Squeezy'),
			metering: unstated('Lemon Squeezy'),
			payments: 'It is the checkout',
			seller: 'Lemon Squeezy is, and it files and pays the sales tax',
			sdks: unstated('Lemon Squeezy'),
			portal: 'Keys in the receipt email, My Orders and the customer portal',
		},
		choose: [
			'You already sell there and want to change nothing until the closing date.',
			'You want one company to be the seller and file the sales tax; Cool Beans leaves both with you.',
		],
		fit: 'Your app already calls the Lemon Squeezy licence API and you need somewhere for those calls to go. Point the base URL at Cool Beans, issue fresh keys to existing buyers, and new sales through Stripe or PayPal issue keys by themselves.',
		questions: [
			{
				question: 'Can I import my Lemon Squeezy keys into Cool Beans?',
				answer:
					'There is no key import today. Existing buyers get a new Cool Beans key by email, which the beans CLI can issue from an exported customer list.',
			},
			{
				question: 'Does my app need new code to move from Lemon Squeezy?',
				answer:
					'The activate, validate and deactivate routes under /v1/licenses take the same requests and return the same response shapes, so the client changes its base URL and keeps its code.',
			},
		],
		sources: [
			{ label: 'Lemon Squeezy pricing', href: 'https://www.lemonsqueezy.com/pricing' },
			{
				label: 'Lemon Squeezy: Saying goodbye',
				href: 'https://www.lemonsqueezy.com/blog/saying-goodbye-to-lemon-squeezy',
			},
			{ label: 'Lemon Squeezy migration guide', href: 'https://docs.lemonsqueezy.com/migration' },
			{
				label: 'Lemon Squeezy: generating licence keys',
				href: 'https://docs.lemonsqueezy.com/help/licensing/generating-license-keys',
			},
			{
				label: 'Lemon Squeezy: keys and subscriptions',
				href: 'https://docs.lemonsqueezy.com/help/licensing/license-keys-subscriptions',
			},
			{ label: 'Lemon Squeezy License API', href: 'https://docs.lemonsqueezy.com/api/license-api' },
			{
				label: 'Lemon Squeezy customer portal',
				href: 'https://docs.lemonsqueezy.com/help/online-store/customer-portal',
			},
		],
	}),
	compared({
		id: 'paddle',
		name: 'Paddle',
		maker: 'Paddle',
		description:
			'Paddle Billing sells software as merchant of record and leaves licence keys to you. Where Cool Beans fits beside it and where it stops, with sources.',
		lead: 'Paddle is a merchant of record for software sales. Its current product, Paddle Billing, marks licence key generation as deprecated, so sellers there bring their own key service.',
		theirs: {
			price: '5% + 50¢ per checkout transaction',
			source: unstated('Paddle'),
			selfhost: unstated('Paddle'),
			models: 'Licence keys are deprecated in Paddle Billing',
			seats: 'Activation is deprecated in Paddle Billing',
			offline: unstated('Paddle'),
			metering: unstated('Paddle'),
			payments: 'It is the checkout',
			seller: 'Paddle is, and it collects the tax and submits the returns',
			sdks: 'Billing API SDKs for Node.js, PHP, Python and Go',
			portal: 'A portal for subscriptions, payments and invoices',
		},
		choose: [
			'You want a merchant of record to handle sales tax in every country you sell to.',
			'You sell subscriptions and want Paddle to run the checkout, the invoices and the tax returns.',
			'You are happy to write the webhook handler that turns a completed transaction into a key.',
		],
		fit: 'You sell through Stripe or PayPal, where a payment becomes a key with nothing to write. Beside Paddle, Cool Beans has no built-in connection: your own handler for a completed transaction would call the admin API to issue each key.',
		questions: [
			{
				question: 'Does Paddle still generate licence keys?',
				answer:
					'Paddle Classic did. In its comparison of the two products, Paddle lists licence key generation and activation as deprecated in Paddle Billing and tells sellers to build fulfilment from transaction webhooks.',
			},
			{
				question: 'Can Cool Beans issue keys for Paddle sales?',
				answer:
					'Through code you write: a handler for Paddle’s completed-transaction webhook calls POST /admin/keys, which issues a key and emails it to the buyer. The automatic wiring covers Stripe and PayPal.',
			},
		],
		sources: [
			{ label: 'paddle.com', href: 'https://www.paddle.com/' },
			{ label: 'Paddle pricing', href: 'https://www.paddle.com/pricing' },
			{
				label: 'Paddle: Classic and Billing compared',
				href: 'https://developer.paddle.com/migrate/paddle-classic/learn/feature-comparison.md',
			},
			{
				label: 'Paddle: migrating from Lemon Squeezy',
				href: 'https://developer.paddle.com/migrate/other-platforms/lemon-squeezy.md',
			},
		],
	}),
	compared({
		id: 'gumroad',
		name: 'Gumroad',
		maker: 'Gumroad',
		description:
			'Gumroad sells digital products and hands each buyer a licence key you verify with one call. How that compares with Cool Beans, with sources.',
		lead: 'Gumroad is a storefront that can attach a licence key to each sale. Enforcement is left to the seller: Gumroad counts uses, and your app decides what a count means.',
		theirs: {
			price: '10% + 50¢ per sale through your own links; 30% through its Discover marketplace',
			source: 'An MIT licence on its public repository',
			selfhost: unstated('Gumroad'),
			models: 'A key per sale; membership keys report when the subscription ended',
			seats: 'A uses counter you enforce yourself, and multi-seat licences',
			offline: unstated('Gumroad'),
			metering: unstated('Gumroad'),
			payments: 'It is the checkout',
			seller: 'Gumroad is, and it collects and remits sales tax',
			sdks: unstated('Gumroad'),
			portal: 'Keys on the receipt, the download page and a key lookup page',
		},
		choose: [
			'You want buyers to find you: Gumroad’s Discover marketplace brings customers from outside your own audience.',
			'You sell a small tool alongside other digital goods and want one storefront, with emails, discount codes and affiliates.',
			'A single verify call on launch is all the licensing your product needs.',
		],
		fit: 'Your product needs a limit the server enforces: a number of machines per key, floating seats, a trial that ends, or a check that passes on a plane. Those are settings in Cool Beans and code you would write around a Gumroad key.',
		questions: [
			{
				question: 'Does Gumroad limit how many devices a key works on?',
				answer:
					'Gumroad says licence key enforcement is completely up to the creator. Its verify call can raise a uses count, and your app reads that number and decides.',
			},
			{
				question: 'Can I sell on Gumroad and license with Cool Beans?',
				answer:
					'Cool Beans has no Gumroad connection. Keys for sales made elsewhere are issued by hand in the console, with the CLI, or by your own code calling the admin API.',
			},
		],
		sources: [
			{ label: 'Gumroad pricing', href: 'https://gumroad.com/pricing' },
			{ label: 'Gumroad features', href: 'https://gumroad.com/features' },
			{
				label: 'Gumroad help: licence keys',
				href: 'https://gumroad.com/help/article/76-license-keys',
			},
			{
				label: 'Gumroad help: is Gumroad for me',
				href: 'https://gumroad.com/help/article/64-is-gumroad-for-me',
			},
			{
				label: 'Gumroad licence file',
				href: 'https://github.com/antiwork/gumroad/blob/main/LICENSE.md',
			},
		],
	}),
	compared({
		id: 'cryptlex',
		name: 'Cryptlex',
		maker: 'Cryptlex',
		description:
			'Cryptlex licenses desktop, server and embedded software with SDKs in many languages. Cool Beans is open source at a flat price. Compared, with sources.',
		lead: 'Cryptlex is a hosted licensing platform for desktop, server and embedded applications. It reaches further into languages and enterprise sales than Cool Beans, at a monthly price that follows activations.',
		theirs: {
			price: 'From $100 a month for 1,000 active activations; a 30-day free trial',
			source: unstated('Cryptlex'),
			selfhost: 'On the Enterprise plan, through sales',
			models: 'Perpetual, subscription and trial',
			seats: 'Node-locked and floating, hosted or on an on-premise floating server',
			offline: 'Offline activation by request and response file, with RSA signatures',
			metering: 'Yes, usage-based licensing with meters',
			payments: 'Integrations with Stripe, Paddle and FastSpring',
			seller: unstated('Cryptlex'),
			sdks: 'C, C++, C#, Java, Python, Node.js, Go, Rust, Flutter and more',
			portal: 'Yes, a branded self-service portal',
		},
		choose: [
			'Your product is written in C++, C#, Delphi, Java or another language Cryptlex ships an SDK for.',
			'You sell through resellers and want them to manage licences for their own customers.',
			'A buyer’s procurement team asks for ISO 27001 certification.',
			'You license embedded devices or run a floating licence server inside a customer’s network.',
		],
		fit: 'Your app is written in TypeScript or Swift, or you are comfortable calling a small HTTP API from another language. You want to read the source of the thing that decides who can use your software, and to pay the same amount in a good month as in a quiet one.',
		questions: [
			{
				question: 'Can I self-host Cryptlex?',
				answer:
					'Cryptlex lists self-hosted deployment on its Enterprise plan, priced on request. Cool Beans self-hosts from a public repository with docker compose, on every plan including none.',
			},
			{
				question: 'How does Cryptlex pricing differ from Cool Beans?',
				answer:
					'Cryptlex plans step up with active activations, starting at $100 a month for 1,000. Cool Beans Cloud Pro is one price for any number of products, licences and activations.',
			},
		],
		sources: [
			{ label: 'cryptlex.com', href: 'https://cryptlex.com/' },
			{ label: 'Cryptlex pricing', href: 'https://cryptlex.com/pricing' },
			{ label: 'Cryptlex documentation', href: 'https://cryptlex.com/docs' },
			{
				label: 'Cryptlex offline licences',
				href: 'https://cryptlex.com/docs/licensing-models/offline-licenses',
			},
			{
				label: 'Cryptlex LexActivator SDKs',
				href: 'https://cryptlex.com/docs/sdks-and-apis/lexactivator',
			},
			{
				label: 'Cryptlex customer portal',
				href: 'https://cryptlex.com/docs/customers/customer-portal',
			},
		],
	}),
	compared({
		id: 'licensespring',
		name: 'LicenseSpring',
		maker: 'LicenseSpring',
		description:
			'LicenseSpring licenses software with hardware keys, many SDKs and enterprise options. Cool Beans is MIT and flat priced. Each compared, with sources.',
		lead: 'LicenseSpring is a hosted licensing platform aimed at software companies with enterprise customers. Its plans grow with active licences and add features tier by tier.',
		theirs: {
			price: 'Free for 100 active licences on one product; Business Starter is $199 a month',
			source: unstated('LicenseSpring'),
			selfhost: 'Self-hosted deployment options on the Enterprise plan',
			models: 'Perpetual, time-limited, subscription and consumption, with a trial flag',
			seats: 'Node-locked and floating',
			offline: 'Offline licence-file exchange, and an air-gapped activation code flow',
			metering: 'Yes, usage-based and metered, from the Business Plus plan',
			payments: 'Integrations with Stripe, FastSpring and Shopify',
			seller: unstated('LicenseSpring'),
			sdks: '.NET, C++, Java, Python, Node.js, Go, Swift, Android, Unity, Rust and Delphi',
			portal: 'Yes, a white-labelled end-user portal',
		},
		choose: [
			'You bind licences to hardware: LicenseSpring supports YubiKey hardware keys and node-locking to a TPM 2.0 chip or the Apple Secure Enclave.',
			'Your sales team works in Salesforce or HubSpot and wants licensing connected to it.',
			'An enterprise customer requires regional data residency or a single-tenant deployment.',
			'You ship a Unity game or an Android app and want an SDK for it.',
		],
		fit: 'You are an indie developer or a small team selling direct. A free cloud plan that holds 500 active licences, an upgrade at $99 a year and a codebase you can read suit that size of business.',
		questions: [
			{
				question: 'Does LicenseSpring have a free plan?',
				answer:
					'Yes. LicenseSpring lists a free plan with one product, 100 active licences per account and 1,000 API requests a month. Cool Beans Cloud Free leaves validations uncapped.',
			},
			{
				question: 'Which one handles air-gapped machines?',
				answer:
					'Both describe a flow for machines that never reach the network. LicenseSpring documents an air-gapped activation code; Cool Beans has the vendor sign an activation for the machine’s fingerprint, which the customer pastes in.',
			},
		],
		sources: [
			{ label: 'licensespring.com', href: 'https://licensespring.com/' },
			{ label: 'LicenseSpring pricing', href: 'https://licensespring.com/pricing' },
			{ label: 'LicenseSpring documentation', href: 'https://docs.licensespring.com/' },
			{
				label: 'LicenseSpring licence types',
				href: 'https://docs.licensespring.com/license-entitlements/license-types.md',
			},
			{
				label: 'LicenseSpring offline activation',
				href: 'https://docs.licensespring.com/license-entitlements/license-activation-types/offline-license-activation.md',
			},
			{
				label: 'LicenseSpring air-gapped activation',
				href: 'https://docs.licensespring.com/license-entitlements/license-activation-types/air-gapped-license-activation.md',
			},
			{
				label: 'LicenseSpring hardware keys',
				href: 'https://docs.licensespring.com/license-entitlements/license-activation-types/hardware-key-licensing.md',
			},
			{
				label: 'LicenseSpring Stripe integration',
				href: 'https://docs.licensespring.com/integrations/stripe.md',
			},
		],
	}),
];
