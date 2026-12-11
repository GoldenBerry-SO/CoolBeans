// ABOUTME: The how-to guides, each answering one job a developer searches for. A guide first shows the way that uses
// ABOUTME: what the reader already has, with the maker's own page as the source, and then how Cool Beans does it.
// The steps for other people's tools follow their makers' documentation, read on the day in `checked`; read it
// again before changing a step. A guide that only sold the product would help nobody who came with a question.

export interface Guide {
	slug: string;
	path: string;
	/** The link text in the footer and on the guides page. */
	label: string;
	/** Under 60 characters with the brand. */
	title: string;
	/** At most 155 characters. */
	description: string;
	heading: string;
	lead: string;
	/** Ways that need nothing new, in the order a reader would do them. */
	already: { title: string; steps: string[]; source: { label: string; href: string } }[];
	ours: {
		intro: string;
		/** In order: the numbers carry meaning. */
		steps: { title: string; detail: string }[];
		page: { href: string; label: string };
		/** The close-up that plays on this guide, where one shows the job. */
		film?: 'issue' | 'offline';
	};
	checked: string;
}

const checked = '2026-12-11';
const guide = (entry: Omit<Guide, 'path' | 'title' | 'checked'>): Guide => ({
	...entry,
	path: `/guides/${entry.slug}`,
	title: `${entry.label} | Cool Beans`,
	checked,
});

const nodeCrypto = (anchor: string, label: string) => ({
	label: `Node.js: ${label}`,
	href: `https://nodejs.org/api/crypto.html#${anchor}`,
});

export const guides: Guide[] = [
	guide({
		slug: 'licence-key-after-stripe-checkout',
		label: 'Licence key after Stripe Checkout',
		heading: 'How to generate a licence key after Stripe Checkout',
		description:
			'Issue a licence key when a Stripe Checkout payment completes: the webhook, the signature check, one key per session, and what to do on a refund.',
		lead: 'A buyer pays in Stripe Checkout and expects a key in their inbox a moment later. Stripe documents the four parts you need to build that yourself, and they are below in the order you would write them.',
		already: [
			{
				title: 'Listen for the Checkout events',
				steps: [
					'Create a webhook endpoint and subscribe it to checkout.session.completed and checkout.session.async_payment_succeeded.',
					'In the handler, retrieve the Checkout Session with line_items expanded and read its payment_status.',
					'Fulfil when the status is anything other than unpaid: that is the moment to create the key.',
					'Stripe also recommends triggering the same function from your landing page, using {CHECKOUT_SESSION_ID} in the success_url, because the buyer may arrive before the webhook does.',
				],
				source: {
					label: 'Stripe: Fulfill orders',
					href: 'https://docs.stripe.com/checkout/fulfillment',
				},
			},
			{
				title: 'Verify the signature on the raw body',
				steps: [
					'Read the Stripe-Signature header and the request body exactly as it arrived, before any JSON parser touches it.',
					'Pass both, with the endpoint’s signing secret, to constructEvent() in the Stripe library.',
					'Reject the request when that call throws.',
				],
				source: { label: 'Stripe: Webhooks', href: 'https://docs.stripe.com/webhooks' },
			},
			{
				title: 'Make one key per session',
				steps: [
					'Stripe warns that the fulfilment function can be called several times for the same session, possibly at once, so store the Checkout Session ID in a column with a unique constraint and insert before you issue.',
					'Draw each character of the key with crypto.randomInt(), which Node documents as free of modulo bias.',
					'Save the key against the session and email it to the address on the session.',
				],
				source: nodeCrypto('cryptorandomintmin-max-callback', 'crypto.randomInt'),
			},
			{
				title: 'Take the key back when the money goes back',
				steps: [
					'Subscribe to charge.refunded, which fires for full and partial refunds, and disable the key on a full one.',
					'Subscribe to customer.subscription.deleted, which fires when a subscription ends, and disable the keys it paid for.',
				],
				source: {
					label: 'Stripe: Types of events',
					href: 'https://docs.stripe.com/api/events/types',
				},
			},
		],
		ours: {
			intro:
				'Cool Beans is that handler, already written. You keep your Stripe account and your prices; a payment turns into a key, and a refund, a chargeback or an ended subscription turns it off.',
			steps: [
				{
					title: 'Connect Stripe',
					detail:
						'Use Connect Stripe in the console, or beans stripe connect from the CLI. Either one registers the webhook endpoint through the Stripe API and stores its signing secret.',
				},
				{
					title: 'Map a price to a grant',
					detail:
						'A grant says what one Stripe price buys. A one-time price issues a perpetual licence and a recurring price issues a subscription licence whose expiry follows the paid period.',
				},
				{
					title: 'Sell',
					detail:
						'On checkout.session.completed the service records the purchase, issues the key and emails it. A unique checkout id keeps it to one key when the webhook and your success page arrive together.',
				},
				{
					title: 'Show the key on your success page',
					detail:
						'GET /v1/purchase/session/:checkout_session_id returns the licence for a paid session, issuing it first if the webhook is still on its way.',
				},
			],
			page: { href: '/docs/payments', label: 'Payments in the docs' },
			film: 'issue',
		},
	}),
	guide({
		slug: 'offline-licence-verification-ed25519',
		label: 'Offline licence checks with Ed25519',
		heading: 'How to verify a licence offline with Ed25519',
		description:
			'Sign a licence on your server and verify it inside the app with no network: Ed25519 keys from OpenSSL, signing in Node, checking in Node or Swift.',
		lead: 'An app that phones home on every launch stops working on a plane. A signature fixes that: the server signs a small statement about the licence, and the app checks it with a public key it carries.',
		already: [
			{
				title: 'Make a key pair with OpenSSL',
				steps: [
					'Run openssl genpkey -algorithm ED25519 -out private.pem to create the private key.',
					'Run openssl pkey -in private.pem -pubout -out public.pem to write the public half.',
					'Keep private.pem on the server only. The public key is 32 bytes and ships inside the app.',
				],
				source: {
					label: 'OpenSSL: openssl-genpkey',
					href: 'https://docs.openssl.org/master/man1/openssl-genpkey/',
				},
			},
			{
				title: 'Sign the licence on the server',
				steps: [
					'Write the facts as JSON: the key, the product, the device it was activated on, and an expiry for the statement itself.',
					'Call crypto.sign(null, data, privateKey). Node requires the algorithm argument to be null for Ed25519.',
					'Send the JSON and the 64-byte signature to the app together, and store both on the device.',
				],
				source: nodeCrypto('cryptosignalgorithm-data-key-callback', 'crypto.sign'),
			},
			{
				title: 'Verify in JavaScript',
				steps: [
					'In Node, call crypto.verify(null, data, publicKey, signature) and read the boolean.',
					'In a browser, Electron renderer or Tauri webview, import the public key and call crypto.subtle.verify() with { name: "Ed25519" }.',
					'Only after the signature passes, parse the JSON and compare its device and expiry with the machine in front of you.',
				],
				source: {
					label: 'MDN: SubtleCrypto.verify()',
					href: 'https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/verify',
				},
			},
			{
				title: 'Verify in Swift',
				steps: [
					'Create a Curve25519.Signing.PublicKey with init(rawRepresentation:) from the 32 public key bytes.',
					'Call isValidSignature(_:for:) with the signature and the exact bytes that were signed.',
				],
				source: {
					label: 'Apple: Curve25519.Signing.PublicKey',
					href: 'https://developer.apple.com/documentation/cryptokit/curve25519/signing/publickey',
				},
			},
		],
		ours: {
			intro:
				'The signature is the short part. The decisions around it are the long part: how old a statement may be, what a wound-back clock means, how a renewal reaches a laptop that stayed offline. Cool Beans ships those decisions in its SDKs.',
			steps: [
				{
					title: 'Embed the public key',
					detail:
						'Copy the product’s public key from the console into your source. An install that has never been online then has something to check a signature against.',
				},
				{
					title: 'Call open() on launch',
					detail:
						'Online, it validates and stores a fresh signed token, valid for seven days by default. With the network off, it verifies the stored token and answers allow with the reason cached.',
				},
				{
					title: 'Let grace do its work',
					detail:
						'Past the token’s lifetime a paid licence stays unlocked in a grace state while the SDK keeps trying. A signed expiry in the past ends access, and a trial gets no grace.',
				},
				{
					title: 'Activate machines that never connect',
					detail:
						'For an air-gapped machine, the app shows a fingerprint, you sign an activation for it in the console, and the customer pastes the result in. That activation is bound to the one machine.',
				},
			],
			page: { href: '/docs/offline', label: 'Offline verification in the docs' },
			film: 'offline',
		},
	}),
	guide({
		slug: 'licence-mac-app-outside-app-store',
		label: 'Licensing a Mac app sold direct',
		heading: 'How to license a Mac app sold outside the App Store',
		description:
			'Selling a Mac app from your own site: sign with Developer ID, notarise and staple, keep the licence key in the Keychain and verify it with CryptoKit.',
		lead: 'Outside the Mac App Store there is no receipt from Apple to check, so the app needs its own answer to who paid. macOS gives you most of the parts, and Apple documents each one.',
		already: [
			{
				title: 'Sign with Developer ID',
				steps: [
					'Sign the app with a Developer ID certificate and enable the Hardened Runtime capability.',
					'Apple then notarises the build, and Gatekeeper shows that in the dialog a buyer sees on first launch.',
				],
				source: {
					label: 'Apple: Notarizing macOS software before distribution',
					href: 'https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution',
				},
			},
			{
				title: 'Notarise and staple from the command line',
				steps: [
					'Zip the app with ditto -c -k --keepParent.',
					'Upload the archive with xcrun notarytool submit and the --wait flag.',
					'Run xcrun stapler staple on the app itself, since a ZIP cannot be stapled, and zip the stapled app for download.',
				],
				source: {
					label: 'Apple: Customizing the notarization workflow',
					href: 'https://developer.apple.com/documentation/security/customizing-the-notarization-workflow',
				},
			},
			{
				title: 'Keep the key in the Keychain',
				steps: [
					'Store the licence key with SecItemAdd as a kSecClassGenericPassword item, which keeps it out of a preferences file anyone can copy.',
					'Set kSecAttrSynchronizable only if one purchase should unlock every Mac on the buyer’s iCloud account.',
				],
				source: {
					label: 'Apple: SecItemAdd',
					href: 'https://developer.apple.com/documentation/security/secitemadd(_:_:)',
				},
			},
			{
				title: 'Check a signed licence with CryptoKit',
				steps: [
					'Have your server sign the licence details with an Ed25519 private key and return the signature beside them.',
					'Compile the matching public key into the app and call isValidSignature(_:for:) on it at launch.',
					'The public key travels inside the signed bundle, so replacing it changes the app’s code signature.',
				],
				source: {
					label: 'Apple: isValidSignature(_:for:)',
					href: 'https://developer.apple.com/documentation/cryptokit/curve25519/signing/publickey/isvalidsignature(_:for:)',
				},
			},
		],
		ours: {
			intro:
				'The Cool Beans Swift SDK is those parts assembled for direct distribution: Keychain storage, CryptoKit verification and a server that counts activations for you.',
			steps: [
				{
					title: 'Add the package',
					detail:
						'Add coolbeans-swift with SwiftPM. It supports macOS 11 and later, and iOS 14 and later.',
				},
				{
					title: 'Open the licence at launch',
					detail:
						'await cb.open(licenseKey: key) activates the Mac on first run and validates after that. Branch on state.decision and show your key form when the reason is .uninitialized.',
				},
				{
					title: 'Decide about iCloud',
					detail:
						'syncsViaICloud is off by default, so each Mac activates separately and takes a seat of its own. Turn it on and a second Mac on the same account finds the key waiting.',
				},
				{
					title: 'Let customers move machines',
					detail:
						'The device identity comes from the Mac’s hardware, so a reinstall keeps its seat. A customer who replaces a Mac frees the old seat in the portal.',
				},
			],
			page: { href: '/docs/sdk-swift', label: 'The Swift SDK in the docs' },
		},
	}),
	guide({
		slug: 'licence-electron-app',
		label: 'Licensing an Electron app',
		heading: 'How to license an Electron app',
		description:
			'Where licence code belongs in an Electron app: the main process, a file under userData, safeStorage for the key, and ASAR integrity for the bundle.',
		lead: 'An Electron app is a Node process and a web page in one bundle, and the licence check has to live in the right half. Electron’s own APIs cover storage, encryption and the network call.',
		already: [
			{
				title: 'Keep licence state under userData',
				steps: [
					'Call app.getPath("userData") in the main process. Electron describes it as the directory for your app’s configuration files.',
					'Write the licence key and a device id to a file there, so both survive restarts and updates.',
				],
				source: {
					label: 'Electron: app.getPath',
					href: 'https://www.electronjs.org/docs/latest/api/app',
				},
			},
			{
				title: 'Encrypt the key with safeStorage',
				steps: [
					'Check isAsyncEncryptionAvailable() once the app is ready.',
					'Encrypt with encryptStringAsync() before writing and decrypt with decryptStringAsync() after reading. The synchronous methods are deprecated.',
					'Electron uses Keychain Access on macOS, DPAPI on Windows and kwallet or gnome-libsecret on Linux.',
				],
				source: {
					label: 'Electron: safeStorage',
					href: 'https://www.electronjs.org/docs/latest/api/safe-storage',
				},
			},
			{
				title: 'Call your licence server from the main process',
				steps: [
					'Use net.fetch() in the main process after the ready event. It goes through Chromium’s network stack.',
					'Send the renderer one fact over IPC, licensed or locked, and keep the key out of web content.',
				],
				source: { label: 'Electron: net', href: 'https://www.electronjs.org/docs/latest/api/net' },
			},
			{
				title: 'Turn on ASAR integrity',
				steps: [
					'Enable the EnableEmbeddedAsarIntegrityValidation and OnlyLoadAppFromAsar fuses when you package.',
					'Electron then checks the archive’s header hash at startup and quits on a mismatch, on macOS and on Windows.',
				],
				source: {
					label: 'Electron: ASAR integrity',
					href: 'https://www.electronjs.org/docs/latest/tutorial/asar-integrity',
				},
			},
		],
		ours: {
			intro:
				'The Cool Beans TypeScript SDK runs in the Electron main process with zero runtime dependencies. It handles activation, the offline token and the seat; you supply the storage.',
			steps: [
				{
					title: 'Create the client in main',
					detail:
						'new CoolBeans({ product, storage }) with a storage object that reads and writes a file under userData. The SDK refuses to start without durable storage, since a fresh device id on every launch would spend a seat each time.',
				},
				{
					title: 'Open on boot and when a key is pasted',
					detail:
						'const state = await cb.open(licenseKey). Lock the window when state.decision is deny, and pass onChange to hear about a revocation while the app is running.',
				},
				{
					title: 'Gate features on entitlements',
					detail:
						'state.entitlements is signed into the token on the server, so one binary can sell Basic and Pro. Read capabilities from it and treat the plan name as a label.',
				},
				{
					title: 'Release on sign-out',
					detail:
						'await cb.release() gives the seat back, and cb.stop() on quit cancels the background refresh.',
				},
			],
			page: { href: '/docs/sdk-typescript', label: 'The TypeScript SDK in the docs' },
		},
	}),
];
