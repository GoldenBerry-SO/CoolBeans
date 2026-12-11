// ABOUTME: Serves /.well-known/security.txt (RFC 9116), so someone who finds a flaw knows where to report it.
// ABOUTME: The address and the day the file stops being current live in src/catalog/company.ts.
import type { APIRoute } from 'astro';
import { securityContact, securityTxtExpires } from '../../catalog/company';
import { REPO, SITE } from '../../catalog/site';

export const GET: APIRoute = () => {
	const lines = [
		`Contact: mailto:${securityContact}`,
		`Contact: ${REPO}/security/advisories/new`,
		`Expires: ${securityTxtExpires}`,
		'Preferred-Languages: en',
		`Canonical: ${SITE}/.well-known/security.txt`,
		`Policy: ${REPO}/blob/main/SECURITY.md`,
	];
	return new Response(`${lines.join('\n')}\n`, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
};
