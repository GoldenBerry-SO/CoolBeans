// ABOUTME: The harness clock has to start after the real calendar date (see fakeClock in harness.ts).
// ABOUTME: When the calendar catches up, this names the line to change, ahead of the tests it breaks.

import { describe, expect, it } from 'vitest';
import { fakeClock } from './harness.js';

describe('the harness clock', () => {
	it('starts after the real calendar date', () => {
		expect(
			fakeClock().now().getTime(),
			'fakeClock() in src/test/harness.ts starts in the real past: move its start date forward',
		).toBeGreaterThan(Date.now());
	});
});
