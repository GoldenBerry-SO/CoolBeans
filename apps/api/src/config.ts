// ABOUTME: Environment config parsing and validation (PRD §18) — fail fast on insecure defaults.
// ABOUTME: Pure over an env record so tests construct config without touching process.env.

export interface Config {
	databaseUrl: string;
	port: number;
	/**
	 * The instance-wide admin credential. Optional, and absent on the hosted deployment:
	 * it is global god-mode with no account behind it, which cannot coexist with
	 * multi-tenancy. Self-host still requires it. When it is set and more than one account
	 * exists, a request must name its account with X-Coolbeans-Account.
	 */
	adminToken?: string;
	/** Hex secret that encrypts signing private keys at rest. */
	signingKeySecret: string;
	tokenTtlDays: number;
	/**
	 * Days added to a licence's expiry when it goes into a signed offline token.
	 *
	 * The SDK treats a past `expires_at` as definitive, so the raw expiry would lock out a
	 * subscriber who renewed while offline and is still holding a stale token. Buffering the
	 * claim gives them room to reconnect, and keeps that policy on the server where it can be
	 * changed without shipping an app update. Never applied to trials.
	 */
	offlineTokenBufferDays: number;
	/**
	 * TTL for a vendor-issued offline activation, in days. Much longer than the normal
	 * token TTL because an air-gapped machine can never refresh — it gets one token and
	 * lives on it. Always clamped to the licence's own expiry, so a long TTL cannot
	 * outlive what the customer paid for.
	 */
	offlineActivationTtlDays: number;
	stripe?: {
		secretKey: string;
		webhookSecret?: string;
		/**
		 * Point the Stripe SDK somewhere other than api.stripe.com. Only for local
		 * journey tests against a mock — unset in production, where it must be the
		 * real Stripe.
		 */
		apiBase?: string;
	};
	/**
	 * Stripe for *our* subscription business: customers paying the operator for hosted Cool
	 * Beans. Entirely separate from `stripe` above, which is a customer's own integration
	 * for selling their software. Different keys, different webhook URL, different secret.
	 *
	 * Its presence is also what puts the instance in cloud mode: plan limits apply and
	 * public signup is open. No billing config means self-host, which is unlimited.
	 */
	billing?: {
		stripeSecretKey: string;
		stripeWebhookSecret?: string;
		proPriceId: string;
		/** Journey tests only, same seam as stripe.apiBase. Unset in production. */
		apiBase?: string;
	};
	/**
	 * Stripe Connect for cloud multi-vendor: the platform credential that makes scoped calls
	 * on behalf of each connected account (Stripe-Account header) and verifies the single
	 * platform Connect webhook. Its presence is what enables cloud vendor onboarding. Separate
	 * from `stripe` (self-host, one account) and `billing` (us charging customers).
	 */
	connect?: {
		secretKey: string;
		/** The Connect OAuth client id (ca_...), for building the vendor authorization URL. */
		clientId?: string;
		webhookSecret?: string;
		/** Journey/tests only, same seam as stripe.apiBase. Unset in production. */
		apiBase?: string;
	};
	paypal?: { clientId: string; secret: string; webhookId: string };
	email?:
		| {
				provider: 'resend';
				apiKey: string;
				/**
				 * Point the Resend client somewhere other than api.resend.com. Only for
				 * local journey tests against a mock — unset in production.
				 */
				baseUrl?: string;
		  }
		| { provider: 'smtp'; host: string; port: number; user?: string; pass?: string }
		| {
				/** Development only: log emails instead of delivering them. */
				provider: 'console';
		  };
	redisUrl?: string;
	/**
	 * The verified From address for platform-sent mail (EMAIL_SENDER). On cloud, key and
	 * recovery emails must come from a domain we have verified, not a customer's arbitrary
	 * one, so this is used as the sender and the product's own address becomes Reply-To.
	 * Unset on self-host, where the per-product `email_from` is honoured directly.
	 */
	emailSender?: string;
	/** Where the console/portal are served from, for building portal/billing links. */
	publicUrl: string;
	/**
	 * Print sign-in codes to the log. Local development only — a code is a credential,
	 * and §19 says those are never logged. loadConfig refuses to start with this on
	 * outside development so it cannot be switched on by a copied .env.
	 */
	logMagicCodes: boolean;
}

export class ConfigError extends Error {}

function requireVar(env: NodeJS.ProcessEnv, name: string): string {
	const value = env[name];
	if (!value) throw new ConfigError(`Missing required env var: ${name}`);
	return value;
}

/** Build and validate config from an env record. Throws ConfigError on bad/missing values. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
	// Cloud mode is exactly "billing is configured". One flag, so an instance can never end
	// up enforcing plan limits with no way for anyone to pay to lift them.
	const billingEnabled = Boolean(env.BILLING_STRIPE_SECRET_KEY);

	// Required for self-host, where it is the only way in. Optional on the hosted
	// deployment, which simply does not set it: no credential, no bypass.
	const adminToken = billingEnabled ? env.ADMIN_TOKEN : requireVar(env, 'ADMIN_TOKEN');
	if (adminToken && adminToken.length < 16) {
		throw new ConfigError('ADMIN_TOKEN must be at least 16 characters');
	}
	const signingKeySecret = requireVar(env, 'SIGNING_KEY_SECRET');
	if (signingKeySecret.length < 16) {
		throw new ConfigError('SIGNING_KEY_SECRET must be at least 16 characters');
	}

	const port = Number(env.PORT ?? 3000);
	if (!Number.isInteger(port) || port < 0 || port > 65_535) {
		throw new ConfigError(`PORT must be a valid port number, got "${env.PORT}"`);
	}
	const tokenTtlDays = Number(env.OFFLINE_TOKEN_TTL_DAYS ?? 7);
	if (!Number.isFinite(tokenTtlDays) || tokenTtlDays <= 0) {
		throw new ConfigError(
			`OFFLINE_TOKEN_TTL_DAYS must be a positive number, got "${env.OFFLINE_TOKEN_TTL_DAYS}"`,
		);
	}

	const offlineTokenBufferDays = Number(env.OFFLINE_TOKEN_BUFFER_DAYS ?? 14);
	if (!Number.isFinite(offlineTokenBufferDays) || offlineTokenBufferDays < 0) {
		throw new ConfigError(
			`OFFLINE_TOKEN_BUFFER_DAYS must be zero or a positive number, got "${env.OFFLINE_TOKEN_BUFFER_DAYS}"`,
		);
	}

	const offlineActivationTtlDays = Number(env.OFFLINE_ACTIVATION_TTL_DAYS ?? 365);
	if (!Number.isFinite(offlineActivationTtlDays) || offlineActivationTtlDays <= 0) {
		throw new ConfigError(
			`OFFLINE_ACTIVATION_TTL_DAYS must be a positive number, got "${env.OFFLINE_ACTIVATION_TTL_DAYS}"`,
		);
	}

	const logMagicCodes = env.LOG_MAGIC_CODES === 'true';
	if (logMagicCodes && env.NODE_ENV === 'production') {
		throw new ConfigError(
			'LOG_MAGIC_CODES cannot be enabled with NODE_ENV=production: a sign-in code is a credential and must never reach the logs outside local development.',
		);
	}

	const config: Config = {
		logMagicCodes,
		databaseUrl: env.DATABASE_URL ?? './data/coolbeans.sqlite',
		port,
		adminToken,
		signingKeySecret,
		tokenTtlDays,
		offlineTokenBufferDays,
		offlineActivationTtlDays,
		publicUrl: env.PUBLIC_URL ?? `http://localhost:${env.PORT ?? 3000}`,
		redisUrl: env.REDIS_URL,
		emailSender: env.EMAIL_SENDER,
	};

	if (env.STRIPE_SECRET_KEY) {
		config.stripe = {
			secretKey: env.STRIPE_SECRET_KEY,
			webhookSecret: env.STRIPE_WEBHOOK_SECRET,
			...(env.STRIPE_API_BASE ? { apiBase: env.STRIPE_API_BASE } : {}),
		};
	}
	if (env.CONNECT_STRIPE_SECRET_KEY) {
		// Cloud multi-vendor: the platform Connect credential. Vendors authorize their own
		// Stripe account through Connect, and all their events arrive on ONE platform endpoint
		// keyed by event.account. Separate namespace from STRIPE_* (self-host, one account) and
		// BILLING_STRIPE_* (us charging customers), so the three can never be confused.
		if (env.NODE_ENV === 'production' && !env.CONNECT_STRIPE_WEBHOOK_SECRET) {
			throw new ConfigError(
				'CONNECT_STRIPE_SECRET_KEY is set without CONNECT_STRIPE_WEBHOOK_SECRET: connected-account events would arrive and none could be verified, so no cloud vendor could ever be paid.',
			);
		}
		config.connect = {
			secretKey: env.CONNECT_STRIPE_SECRET_KEY,
			...(env.CONNECT_STRIPE_CLIENT_ID ? { clientId: env.CONNECT_STRIPE_CLIENT_ID } : {}),
			...(env.CONNECT_STRIPE_WEBHOOK_SECRET
				? { webhookSecret: env.CONNECT_STRIPE_WEBHOOK_SECRET }
				: {}),
			...(env.CONNECT_STRIPE_API_BASE ? { apiBase: env.CONNECT_STRIPE_API_BASE } : {}),
		};
	}
	if (env.BILLING_STRIPE_SECRET_KEY) {
		// Always fatal, not just in production: the console would offer an Upgrade button
		// that 500s on click, and every account would sit on Free with no way off it. The
		// operator would hear about it from a support ticket.
		if (!env.BILLING_STRIPE_PRO_PRICE_ID) {
			throw new ConfigError(
				'BILLING_STRIPE_SECRET_KEY is set without BILLING_STRIPE_PRO_PRICE_ID: there would be nothing to sell, so every upgrade attempt would fail.',
			);
		}
		// The money-shaped failure: checkout succeeds, Stripe charges the card, the webhook
		// is rejected for want of a secret, and the customer stays on Free having paid.
		// Allowed outside production so local dev can run the route inert.
		if (!env.BILLING_STRIPE_WEBHOOK_SECRET && env.NODE_ENV === 'production') {
			throw new ConfigError(
				'BILLING_STRIPE_WEBHOOK_SECRET is required with NODE_ENV=production: without it Stripe would charge customers whose upgrade we then never record.',
			);
		}
		// Sharing one Stripe account puts platform subscriptions and customers' product
		// sales on a single event stream, which leaves the price-id filter as the only
		// thing preventing a Cool Beans Pro purchase from issuing somebody a licence key.
		if (env.BILLING_STRIPE_SECRET_KEY === env.STRIPE_SECRET_KEY && env.NODE_ENV === 'production') {
			throw new ConfigError(
				'BILLING_STRIPE_SECRET_KEY and STRIPE_SECRET_KEY are the same Stripe key: platform subscriptions and customer product sales must not share an account, or a Pro purchase can be mistaken for a product sale.',
			);
		}
		config.billing = {
			stripeSecretKey: env.BILLING_STRIPE_SECRET_KEY,
			...(env.BILLING_STRIPE_WEBHOOK_SECRET
				? { stripeWebhookSecret: env.BILLING_STRIPE_WEBHOOK_SECRET }
				: {}),
			proPriceId: env.BILLING_STRIPE_PRO_PRICE_ID,
			...(env.BILLING_STRIPE_API_BASE ? { apiBase: env.BILLING_STRIPE_API_BASE } : {}),
		};
	}
	if (env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET && env.PAYPAL_WEBHOOK_ID) {
		config.paypal = {
			clientId: env.PAYPAL_CLIENT_ID,
			secret: env.PAYPAL_SECRET,
			webhookId: env.PAYPAL_WEBHOOK_ID,
		};
	}
	if (env.EMAIL_PROVIDER === 'console') {
		// Never in production: an instance that quietly logs key emails instead of
		// sending them looks healthy while every buyer waits for a key that never comes.
		if (env.NODE_ENV === 'production') {
			throw new ConfigError(
				'EMAIL_PROVIDER=console only exists for local development: it logs emails instead of delivering them. Use resend or smtp in production.',
			);
		}
		config.email = { provider: 'console' };
	} else if (env.EMAIL_PROVIDER === 'resend' && env.RESEND_API_KEY) {
		config.email = {
			provider: 'resend',
			apiKey: env.RESEND_API_KEY,
			...(env.RESEND_BASE_URL ? { baseUrl: env.RESEND_BASE_URL } : {}),
		};
	} else if (env.EMAIL_PROVIDER === 'smtp' && env.SMTP_HOST) {
		const smtpPort = Number(env.SMTP_PORT ?? 587);
		if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65_535) {
			throw new ConfigError(`SMTP_PORT must be a valid port number, got "${env.SMTP_PORT}"`);
		}
		config.email = {
			provider: 'smtp',
			host: env.SMTP_HOST,
			port: smtpPort,
			user: env.SMTP_USER,
			pass: env.SMTP_PASS,
		};
	}

	// An instance with no sender still issues keys and still answers 200 to Stripe. It
	// looks healthy while every buyer waits for an email that was never sent, and key
	// recovery cannot rescue them either, because that needs a sender too.
	if (!config.email && env.NODE_ENV === 'production') {
		throw new ConfigError(
			'No EMAIL_PROVIDER configured: this instance would issue license keys and never deliver them. Set EMAIL_PROVIDER to resend or smtp.',
		);
	}

	return config;
}
