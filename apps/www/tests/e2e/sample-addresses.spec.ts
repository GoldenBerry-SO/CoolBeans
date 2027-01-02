// ABOUTME: Example addresses must survive Cloudflare's email protection when scripts are off.
// ABOUTME: Leave the real contact link outside every exception.
import { expect, test } from '@playwright/test';

const payment = ['dana@example.com', 'dana@example.com'];
const examples = {
	'/': payment,
	'/guides/licence-key-after-stripe-checkout': payment,
	'/docs/cli': ['you@example.com', 'keys@example.com', 'buyer@example.com', 'buyer@example.com'],
	'/docs/http-api': ['buyer@example.com'],
	'/docs/quickstart': ['you@example.com'],
	'/docs/webhooks': ['someone@example.com'],
};

for (const [path, expected] of Object.entries(examples)) {
	test(`${path} excludes only the fictional addresses from email protection`, async ({
		request,
	}) => {
		const response = await request.get(path);
		expect(response.ok()).toBe(true);
		const html = await response.text();
		const exceptions = [...html.matchAll(/<!--email_off-->(.*?)<!--\/email_off-->/gs)];
		expect(exceptions).toHaveLength(expected.length);
		expect(html.match(/<!--\/?email_off-->/g)).toHaveLength(exceptions.length * 2);
		const addresses = exceptions.flatMap(([, block]) => block.match(/[\w.%+-]+@[\w.-]+/g) ?? []);
		expect(addresses).toEqual(expected);
	});
}
