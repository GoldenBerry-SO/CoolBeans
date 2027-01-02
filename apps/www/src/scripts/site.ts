// ABOUTME: The small behaviours every page shares: the toast, the copy chips, the Product dropdown and the
// ABOUTME: phone menu closing after a tap. Content and navigation work without this file.

const toastEl = document.querySelector<HTMLElement>('[data-toast]');
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(message: string) {
	if (!toastEl) return;
	toastEl.textContent = message;
	toastEl.hidden = false;
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => {
		toastEl.hidden = true;
	}, 1900);
}

for (const el of document.querySelectorAll<HTMLElement>('[data-copy]')) {
	el.addEventListener('click', () => {
		const text = el.dataset.copy ?? '';
		navigator.clipboard?.writeText(text).catch(() => {});
		toast(el.dataset.copyToast ?? 'Copied.');
	});
}

// The disclosures work without scripts. Close the top menu when the reader moves on.
for (const menu of document.querySelectorAll<HTMLDetailsElement>('header details')) {
	const closeOutside = (event: Event) => {
		if (menu.open && event.target instanceof Node && !menu.contains(event.target))
			menu.open = false;
	};
	document.addEventListener('click', closeOutside);
	document.addEventListener('focusin', closeOutside);
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && menu.open && menu.getClientRects().length) {
			menu.open = false;
			menu.querySelector('summary')?.focus({ preventScroll: true });
		}
	});
}

// A link to another section of the current page should leave that section visible.
for (const menu of document.querySelectorAll<HTMLDetailsElement>(
	'header details, details[data-menu]',
)) {
	for (const link of menu.querySelectorAll('a')) {
		link.addEventListener('click', () => {
			menu.open = false;
		});
	}
}

// A reader may already have followed a native link before this script loaded.
// Let an open menu scroll away with the page until it closes.
const header = document.querySelector('header');
if (header) {
	const stickWhenClosed = () => {
		if (header.querySelector('details[open]')) return;
		header.dataset.sticky = '';
		header.removeEventListener('toggle', stickWhenClosed, true);
	};
	header.addEventListener('toggle', stickWhenClosed, true);
	stickWhenClosed();
}

// The code tabs on the landing page: one panel shown, and the copy button takes the shown one.
const tabs = document.querySelectorAll<HTMLElement>('[data-code-tab]');
const panels = document.querySelectorAll<HTMLElement>('[data-code-panel]');
function setTab(name: string) {
	for (const tab of tabs) {
		const active = tab.dataset.codeTab === name;
		tab.setAttribute('aria-pressed', String(active));
		if (active) tab.dataset.active = '';
		else delete tab.dataset.active;
	}
	for (const panel of panels) panel.hidden = panel.dataset.codePanel !== name;
}
for (const tab of tabs) {
	tab.addEventListener('click', () => setTab(tab.dataset.codeTab ?? 'node'));
}
if (tabs.length) setTab('node');

document.querySelector<HTMLElement>('[data-code-copy]')?.addEventListener('click', (e) => {
	const shown = [...panels].find((panel) => !panel.hidden);
	navigator.clipboard?.writeText(shown?.textContent ?? '').catch(() => {});
	toast((e.currentTarget as HTMLElement).dataset.copyToast ?? 'Copied.');
});
