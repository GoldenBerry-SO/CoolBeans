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

// Only confirm a completed write. A slower response must not replace a more recent one.
const manual = document.querySelector<HTMLDialogElement>('[data-manual-copy]');
manual?.querySelector('button')?.addEventListener('click', () => manual.close());
let copyNumber = 0;
async function copy(button: HTMLElement, text: string) {
	if (!text) return;
	const request = ++copyNumber;
	if (toastEl) toastEl.hidden = true;
	try {
		await navigator.clipboard.writeText(text);
	} catch {
		if (request !== copyNumber) return;
		const field = manual?.querySelector('textarea');
		if (!field || !manual?.showModal) {
			toast('Copy unavailable. Select the text to copy it.');
			return;
		}
		field.value = text;
		field.rows = Math.min(8, text.split('\n').length + 1);
		manual.showModal();
		field.focus();
		field.select();
		return;
	}
	if (request === copyNumber) toast(button.dataset.copyToast ?? 'Copied.');
}

for (const el of document.querySelectorAll<HTMLElement>('[data-copy]')) {
	el.addEventListener('click', () => copy(el, el.dataset.copy ?? ''));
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

const copySnippet = document.querySelector<HTMLButtonElement>('[data-code-copy]');
copySnippet?.addEventListener('click', () => {
	const shown = [...panels].find((panel) => !panel.hidden);
	if (shown?.textContent) void copy(copySnippet, shown.textContent);
});
