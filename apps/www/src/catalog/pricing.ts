// ABOUTME: What Cool Beans costs, stated once: the free cloud plan's caps and the flat Pro price (PRD §7).
// ABOUTME: The hero, the pricing table, the questions, the comparisons and structured data all read these values.

// The caps match apps/api/src/services/plan-limits.ts; the price matches the console's billing page.
export const pricing = {
	freeProducts: 1,
	freeLicences: 500,
	proYearlyUsd: 99,
} as const;

export const proPrice = `$${pricing.proYearlyUsd}`;

/** The three buying facts, as the top of the home page states them. */
export const buyingFacts = [
	'Free to self-host under the MIT licence',
	`Cloud free up to ${pricing.freeLicences} active licences`,
	`Cloud Pro ${proPrice} a year, flat`,
];
