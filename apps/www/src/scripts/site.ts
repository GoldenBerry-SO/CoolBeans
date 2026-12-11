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

const navToggle = document.querySelector<HTMLElement>('[data-nav-toggle]');
const navMenu = document.querySelector<HTMLElement>('[data-nav-menu]');
function setNav(open: boolean) {
	if (!navToggle || !navMenu) return;
	navMenu.hidden = !open;
	navToggle.setAttribute('aria-expanded', String(open));
	if (open) navToggle.dataset.open = '';
	else delete navToggle.dataset.open;
}
navToggle?.addEventListener('click', (e) => {
	e.stopPropagation();
	setNav(navMenu ? navMenu.hidden === true : false);
});
document.addEventListener('click', (e) => {
	if (navMenu && !navMenu.hidden && !navMenu.contains(e.target as Node)) setNav(false);
});
document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') setNav(false);
});
for (const link of document.querySelectorAll('[data-nav-close]')) {
	link.addEventListener('click', () => setNav(false));
}

// The phone menus are native disclosures; a tap on a link to a place on the same page closes them.
for (const menu of document.querySelectorAll<HTMLDetailsElement>('details[data-menu]')) {
	for (const link of menu.querySelectorAll('a')) {
		link.addEventListener('click', () => {
			menu.open = false;
		});
	}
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
