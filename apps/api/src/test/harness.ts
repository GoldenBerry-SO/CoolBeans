// ABOUTME: Test harness — builds AppDeps over an in-memory migrated DB with a controllable clock.
// ABOUTME: Used by handler and service tests; no HTTP server, no real email or payment providers.

import type { EmailSender, OutgoingEmail } from '@coolbeans/email';
import { createApp } from '../app.js';
import type { Config } from '../config.js';
import type { AppDeps } from '../deps.js';
import type { BillingSubscription, CheckoutArgs } from '../services/billing-gateway.js';
import { resetKeyThrottle } from '../services/key-throttle.js';
import type { SessionLineItem } from '../services/stripe-gateway.js';
import { testDatabase } from './pg.js';

export interface FakeClock {
	now(): Date;
	advance(ms: number): void;
	set(date: Date): void;
}

// Keep this start date in the future relative to the real wall clock. The offline e2e mints a
// normal 7-day token on this fake clock, but the SDK verifies its `exp` against the real
// Date.now(); once the real calendar passes `start + 7 days`, that token reads as past-TTL and
// offlineState flips valid -> grace. Bump this forward (and only forward) before then.
//
// The Stripe Connect handshake reaches its limit sooner, 15 minutes after `start`: a state row
// takes `expires_at` from this clock and `created_at` from the database's own now(), and the
// table refuses a row that expires before it was created. So the date to bump by is `start`
// itself, and clock-ahead-of-calendar.test.ts fails by name once the calendar reaches it.
export function fakeClock(start = '2028-01-01T09:00:00.000Z'): FakeClock {
	let current = new Date(start).getTime();
	return {
		now: () => new Date(current),
		advance: (ms) => {
			current += ms;
		},
		set: (date) => {
			current = date.getTime();
		},
	};
}

export interface CapturingEmail extends EmailSender {
	sent: OutgoingEmail[];
	failNext: boolean;
}

export function capturingEmail(): CapturingEmail {
	const sent: OutgoingEmail[] = [];
	return {
		sent,
		failNext: false,
		async send(email) {
			if (this.failNext) {
				this.failNext = false;
				throw new Error('Simulated email failure');
			}
			sent.push(email);
		},
	};
}

export const TEST_ADMIN_TOKEN = 'test-admin-token-0123456789';

export function testConfig(overrides: Partial<Config> = {}): Config {
	return {
		// Not used to open anything: the harness gets its database from testDatabase() in
		// pg.ts. Kept truthful so nobody hunts for a SQLite file that no longer exists.
		databaseUrl: 'postgres://unused-tests-run-on-pglite',
		port: 0,
		adminToken: TEST_ADMIN_TOKEN,
		signingKeySecret: 'test-signing-secret-0123456789',
		tokenTtlDays: 7,
		offlineTokenBufferDays: 14,
		offlineActivationTtlDays: 365,
		publicUrl: 'http://localhost:3000',
		logMagicCodes: false,
		...overrides,
	};
}

/** A fake Stripe gateway: 'valid' signature passes, others throw; reads come from maps. */
export function fakeStripeGateway(
	periodEnds: Record<string, string> = {},
	// A bare price id means quantity 1, which is what almost every test wants; pass the
	// object form only when the quantity is the point.
	sessionPrices: Record<string, Array<string | SessionLineItem>> = {},
	extras: {
		invoiceSubscriptions?: Record<string, string>;
		chargeSubscriptions?: Record<string, string>;
		sessions?: Record<string, Record<string, unknown>>;
		/** Stripe returns no secret when an endpoint already exists; set '' to model that. */
		connectSecret?: string;
		/** Model referenced prices for connect verification; an absent id reads as not found. */
		prices?: Record<string, { recurring: boolean; interval?: string }>;
		/** What listPrices returns for the picker (#120); defaults to entries derived from `prices`. */
		priceCatalog?: Array<{
			id: string;
			nickname: string | null;
			productName: string | null;
			unitAmount: number | null;
			currency: string | null;
			recurring: boolean;
			interval?: string;
		}>;
		/** Display names getAccountName should answer with. */
		accountNames?: Record<string, string>;
		/** Authorization codes Stripe would honour, mapped to the account they belong to. */
		connectCodes?: Record<string, { stripeAccountId: string; livemode?: boolean }>;
	} = {},
) {
	const gateway = {
		// The fake serves what the test seeded regardless of account, so a scoped gateway is
		// just itself. Production scopes reads with a Stripe-Account header; that seam is real.
		forAccount() {
			return gateway;
		},
		constructEvent(rawBody: string, signature: string, _secret: string) {
			if (signature !== 'valid') throw new Error('Invalid signature');
			return JSON.parse(rawBody);
		},
		async subscriptionPeriodEnd(subscriptionId: string): Promise<string | null> {
			return periodEnds[subscriptionId] ?? null;
		},
		async sessionLineItems(sessionId: string): Promise<SessionLineItem[]> {
			return (sessionPrices[sessionId] ?? []).map((item) =>
				typeof item === 'string' ? { priceId: item, quantity: 1 } : item,
			);
		},
		async invoiceSubscription(invoiceId: string): Promise<string | null> {
			return extras.invoiceSubscriptions?.[invoiceId] ?? null;
		},
		async subscriptionForCharge(chargeId: string): Promise<string | null> {
			return extras.chargeSubscriptions?.[chargeId] ?? null;
		},
		async getCheckoutSession(sessionId: string): Promise<Record<string, unknown> | null> {
			return extras.sessions?.[sessionId] ?? null;
		},
		async billingPortalSession(customerId: string, returnUrl: string): Promise<string> {
			return `https://billing.stripe.test/${customerId}?return=${encodeURIComponent(returnUrl)}`;
		},
		async getPrice(priceId: string): Promise<{ recurring: boolean; interval?: string } | null> {
			// Explicit override wins. With none, assume the price exists and is an annual
			// subscription iff its id names a yearly tier, so happy-path connect tests pass
			// without seeding.
			if (extras.prices) return extras.prices[priceId] ?? null;
			const yearly = priceId.toLowerCase().includes('year');
			return { recurring: yearly, interval: yearly ? 'year' : undefined };
		},
		async listPrices() {
			if (extras.priceCatalog) return extras.priceCatalog;
			// Derived from `prices` so a test that seeded lookups gets a coherent listing free.
			return Object.entries(extras.prices ?? {}).map(([id, info]) => ({
				id,
				nickname: null,
				productName: null,
				unitAmount: null,
				currency: null,
				recurring: info.recurring,
				interval: info.interval,
			}));
		},
		async getAccountName(accountId: string) {
			return extras.accountNames?.[accountId] ?? null;
		},
		async exchangeConnectCode(code: string) {
			const found = extras.connectCodes?.[code];
			if (!found) return null;
			return { stripeAccountId: found.stripeAccountId, livemode: found.livemode ?? false };
		},
		async connect(args: { productSlug: string; webhookUrl: string }) {
			// Registration only, like the real one: the secret is revealed on create, and
			// extras.connectSecret = '' models Stripe reusing an endpoint and returning none.
			return { webhookSecret: extras.connectSecret ?? `whsec_${args.productSlug}` };
		},
	};
	return gateway;
}

/**
 * A fake platform-billing gateway. Separate from fakeStripeGateway on purpose, mirroring
 * the production split: a test that wires one into the other's slot should not compile.
 *
 * 'valid-billing' is the signature that passes here — deliberately NOT the product
 * webhook's 'valid', so a test cannot accidentally sign a payload for the wrong endpoint
 * and have it work.
 */
export function fakeBillingGateway(
	opts: { subscriptions?: Record<string, BillingSubscription>; nextCustomerId?: string } = {},
) {
	const created: Array<{ email: string; accountId: number }> = [];
	const checkouts: CheckoutArgs[] = [];
	return {
		created,
		checkouts,
		async createCustomer(args: { email: string; accountId: number; name?: string }) {
			created.push({ email: args.email, accountId: args.accountId });
			return opts.nextCustomerId ?? `cus_${args.accountId}`;
		},
		async createCheckoutSession(args: CheckoutArgs) {
			checkouts.push(args);
			return `https://checkout.stripe.test/${args.customerId}`;
		},
		async billingPortalSession(customerId: string, returnUrl: string) {
			return `https://portal.stripe.test/${customerId}?return=${encodeURIComponent(returnUrl)}`;
		},
		constructEvent(rawBody: string, signature: string, _secret: string) {
			if (signature !== 'valid-billing') throw new Error('Invalid signature');
			return JSON.parse(rawBody);
		},
		async getSubscription(subscriptionId: string): Promise<BillingSubscription | null> {
			return opts.subscriptions?.[subscriptionId] ?? null;
		},
	};
}

/** A fake PayPal gateway: verify honors a flag; next-billing from a map. */
export function fakePayPalGateway(
	opts: {
		verified?: boolean;
		nextBilling?: Record<string, string>;
		orders?: Record<string, Record<string, unknown>>;
	} = {},
) {
	return {
		async getOrder(orderId: string): Promise<Record<string, unknown> | null> {
			return opts.orders?.[orderId] ?? null;
		},
		async verify(): Promise<boolean> {
			return opts.verified ?? true;
		},
		async subscriptionNextBilling(id: string): Promise<string | null> {
			return opts.nextBilling?.[id] ?? null;
		},
	};
}

export interface TestHarness {
	deps: AppDeps;
	app: ReturnType<typeof createApp>;
	clock: FakeClock;
	email: CapturingEmail;
	logger: ReturnType<typeof capturingLogger>;
	adminHeaders: Record<string, string>;
}

export interface CapturedLine {
	level: string;
	message: string;
	fields?: Record<string, unknown>;
}

/** A logger that records everything, so a test can assert a secret was NOT logged. */
export function capturingLogger() {
	const lines: CapturedLine[] = [];
	const at = (level: string) => (message: string, fields?: Record<string, unknown>) => {
		lines.push({ level, message, fields });
	};
	const logger = {
		lines,
		debug: at('debug'),
		info: at('info'),
		warn: at('warn'),
		error: at('error'),
		child() {
			return logger;
		},
	};
	return logger;
}

export async function makeHarness(
	overrides: {
		config?: Partial<Config>;
		rateLimit?: AppDeps['rateLimit'];
		authRateLimit?: AppDeps['authRateLimit'];
	} = {},
): Promise<TestHarness> {
	// Throttle state is module-level, so each harness starts from a clean slate.
	resetKeyThrottle();
	const db = await testDatabase();
	const clock = fakeClock();
	const email = capturingEmail();
	const logger = capturingLogger();
	const deps: AppDeps = {
		db,
		config: testConfig(overrides.config),
		logger,
		email,
		rateLimit: overrides.rateLimit,
		authRateLimit: overrides.authRateLimit,
		now: () => clock.now(),
	};
	return {
		deps,
		app: createApp(deps),
		clock,
		email,
		logger,
		adminHeaders: {
			Authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
			'Content-Type': 'application/json',
		},
	};
}
