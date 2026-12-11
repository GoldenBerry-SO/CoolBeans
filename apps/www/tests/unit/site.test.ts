// ABOUTME: Unit tests for what the site says before a browser is involved: the page registry's limits, the docs
// ABOUTME: frontmatter, the house copy rules, the comparison data and the company details.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { alternatives, features } from '../../src/catalog/alternatives';
import { company, legalDetails, securityTxtExpires } from '../../src/catalog/company';
import { homeQuestions, topics } from '../../src/catalog/faq';
import { guides } from '../../src/catalog/guides';
import { docs, home, pages } from '../../src/catalog/pages';
import { buyingFacts, pricing } from '../../src/catalog/pricing';

const docFile = (path: string) => {
	const name = path === '/docs' ? 'index' : path.slice('/docs/'.length);
	return readFileSync(
		fileURLToPath(new URL(`../../src/pages/docs/${name}.md`, import.meta.url)),
		'utf8',
	);
};
/** A docs page's prose: no frontmatter, code blocks, tables or headings. */
const prose = (markdown: string) =>
	markdown
		.split('---')
		.slice(2)
		.join('---')
		.replace(/```[\s\S]*?```/g, '')
		.split('\n')
		.filter((line) => !line.trim().startsWith('|') && !line.startsWith('#'))
		.join(' ')
		.replace(/\s+/g, ' ');
const sentences = (text: string) =>
	text
		.split(/(?<=[.?!])\s+/)
		.map((sentence) => sentence.replace(/^[\s\-*]+|[\s*]+$/g, ''))
		.filter((sentence) => sentence.length > 40);

/** Every piece of copy the search pages show, by page. */
const written: { path: string; copy: string[] }[] = [
	...guides.map((guide) => ({
		path: guide.path,
		copy: [
			guide.lead,
			guide.description,
			...guide.already.flatMap((way) => way.steps),
			guide.ours.intro,
			...guide.ours.steps.map((step) => step.detail),
		],
	})),
	...alternatives.map((app) => ({
		path: app.path,
		copy: [
			app.lead,
			app.description,
			app.notice ?? '',
			app.fit,
			...app.choose,
			...app.questions.map((item) => item.answer),
		],
	})),
	{
		path: '/faq',
		copy: topics.flatMap((topic) => topic.questions.map((entry) => entry.answer)),
	},
];

describe('the page registry', () => {
	it('gives every page a title under 60 characters and a description of 50 to 155', () => {
		for (const entry of pages) {
			expect(entry.title.length, `${entry.path}: ${entry.title}`).toBeLessThan(60);
			expect(entry.description.length, `${entry.path}: description`).toBeGreaterThanOrEqual(50);
			expect(entry.description.length, `${entry.path}: description`).toBeLessThanOrEqual(155);
		}
	});

	it('repeats no address, title or description', () => {
		for (const key of ['path', 'title', 'description'] as const) {
			const values = pages.map((entry) => entry[key]);
			expect(new Set(values).size, key).toBe(values.length);
		}
	});

	it('writes every address in the one form, without a trailing slash', () => {
		for (const { path } of pages) expect(path).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
	});

	it('matches the frontmatter of each docs page', () => {
		for (const entry of docs) {
			const [, frontmatter] = docFile(entry.path).split('---');
			expect(frontmatter, entry.path).toContain(`title: ${entry.heading}\n`);
			expect(frontmatter, entry.path).toContain(`description: ${entry.description}\n`);
		}
	});

	it('states the price on the home page from the one place it is kept', () => {
		expect(home.description).toContain(`$${pricing.proYearlyUsd} a year`);
		expect(home.description).toContain(`${pricing.freeLicences} licences`);
		expect(buyingFacts).toHaveLength(3);
	});
});

describe('the copy', () => {
	it('shares no sentence between two pages that answer a search', () => {
		const seen = new Map<string, string>();
		const all = [
			...written,
			...docs.map((entry) => ({ path: entry.path, copy: [prose(docFile(entry.path))] })),
		];
		for (const { path, copy } of all) {
			for (const sentence of new Set(copy.flatMap(sentences))) {
				expect(seen.get(sentence), `"${sentence}" is on ${path} too`).toBeUndefined();
				seen.set(sentence, path);
			}
		}
	});

	it('keeps the house rules: no em dashes, no exclaiming, the name as two words, the noun spelled licence', () => {
		const strings = [
			...written.flatMap((entry) => entry.copy),
			...pages.flatMap((entry) => [entry.title, entry.description, entry.label]),
			...guides.flatMap((guide) => [
				guide.heading,
				...guide.already.map((way) => way.title),
				...guide.ours.steps.map((step) => step.title),
			]),
			...alternatives.flatMap((app) => [app.heading, ...Object.values(app.theirs)]),
			...features.flatMap((feature) => [feature.label, feature.ours]),
			...topics.flatMap((topic) => [topic.title, ...topic.questions.map((q) => q.question)]),
			...buyingFacts,
		];
		for (const text of strings) {
			expect(text, text).not.toMatch(/—|!/);
			expect(text, text).not.toMatch(/CoolBeans(?![({])/);
			// The noun is "licence"; the verb "to license" and names such as License API keep their s.
			expect(text, text).not.toMatch(
				/\blicense (keys?|layer|server|files?|checks?|kinds?)\b|\b(a|the|per|each|your|MIT|one) licenses?\b/,
			);
		}
	});

	it('ends no heading on a full stop', () => {
		const headings = [
			...pages.map((entry) => entry.title),
			...guides.flatMap((guide) => [
				guide.heading,
				...guide.already.map((way) => way.title),
				...guide.ours.steps.map((step) => step.title),
			]),
			...alternatives.map((app) => app.heading),
			...topics.map((topic) => topic.title),
		];
		for (const heading of headings) expect(heading, heading).not.toMatch(/\.$/);
	});

	it('asks on the home page only questions the questions page answers', () => {
		const all = topics.flatMap((topic) => topic.questions);
		expect(homeQuestions).toHaveLength(4);
		for (const entry of homeQuestions) expect(all).toContain(entry);
	});
});

describe('the comparisons', () => {
	it('fill every row for every product, from sources read on one day', () => {
		expect(alternatives.length).toBeGreaterThanOrEqual(4);
		for (const app of alternatives) {
			for (const feature of features) {
				expect(app.theirs[feature.id]?.length, `${app.id}: ${feature.id}`).toBeGreaterThan(2);
			}
			expect(app.choose.length, app.id).toBeGreaterThanOrEqual(2);
			expect(app.sources.length, app.id).toBeGreaterThanOrEqual(3);
			for (const source of app.sources) expect(source.href).toMatch(/^https:\/\//);
			expect(app.checked).toBe('2026-12-11');
		}
	});

	it('say "Not stated by" the maker by name where a maker is silent', () => {
		for (const app of alternatives) {
			for (const cell of Object.values(app.theirs)) {
				if (/not stated/i.test(cell)) expect(cell).toBe(`Not stated by ${app.maker}`);
			}
		}
	});
});

describe('the guides', () => {
	it('show at least two ways with what the reader has, each with an https source', () => {
		for (const guide of guides) {
			expect(guide.already.length, guide.slug).toBeGreaterThanOrEqual(2);
			for (const way of guide.already) {
				expect(way.steps.length, way.title).toBeGreaterThanOrEqual(2);
				expect(way.source.href).toMatch(/^https:\/\//);
			}
			expect(guide.ours.page.href).toMatch(/^\/docs/);
		}
	});
});

describe('the company details', () => {
	it('are complete, and a placeholder cannot be published', () => {
		expect(company.registryCode).toBe('17419522');
		expect(() => legalDetails({ ...company, vatNumber: 'TBD' })).toThrow(/vatNumber/);
		expect(() => legalDetails({ ...company, address: [] })).toThrow(/address/);
		expect(() => legalDetails({ ...company, registryCode: '123' })).toThrow(/eight digits/);
	});

	it('keep security.txt current for at least a month more', () => {
		const month = 30 * 24 * 60 * 60 * 1000;
		expect(new Date(securityTxtExpires).getTime()).toBeGreaterThan(Date.now() + month);
	});
});
