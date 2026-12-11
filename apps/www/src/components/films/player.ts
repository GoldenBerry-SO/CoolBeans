// ABOUTME: Runs the site's films: one at a time, once each, only while they can be seen.
// ABOUTME: A visitor's pause, scrub or replay always wins over the page's own playback.
// biome-ignore-all lint/style/noNonNullAssertion: the scenes name elements their own markup draws, and a missing one should throw
import { Director } from './engine';

type Scene = (film: Director) => void;
/** fresh and interrupted films may start by themselves; held and done ones wait for the visitor. */
type State = 'fresh' | 'playing' | 'interrupted' | 'held' | 'done';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const reels: Reel[] = [];
let breath = 0;

/** Start the waiting film nearest the middle of the screen, unless one is already playing. */
function next(): void {
	if (document.hidden || reduced.matches || reels.some((reel) => reel.state === 'playing')) return;
	const middle = (reel: Reel) => {
		const box = reel.stage.getBoundingClientRect();
		return Math.abs(box.top + box.height / 2 - innerHeight / 2);
	};
	reels
		.filter((reel) => reel.waiting)
		.sort((a, b) => middle(a) - middle(b))[0]
		?.run();
}

class Reel {
	state: State = 'fresh';
	readonly stage: HTMLElement;
	private readonly world: HTMLElement;
	private readonly button: HTMLButtonElement;
	private readonly scrub: HTMLInputElement;
	private readonly length: number;
	private film?: Director;
	private time = 0;
	private near = false;
	private seen = false;
	/** Set when the visitor stops a neighbour: stay still until scrolled to again. */
	private quiet = false;
	private frame = 0;
	private width = 0;

	constructor(
		private readonly root: HTMLElement,
		private readonly scene: Scene,
	) {
		const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
		this.stage = find('stage');
		this.world = find('world');
		this.button = find('play');
		this.scrub = find('scrub');
		this.length = Number(root.dataset.length);
		this.button.addEventListener('click', () => this.toggle());
		this.scrub.addEventListener('input', () => this.drag(Number(this.scrub.value)));

		new IntersectionObserver(
			(entries) => {
				this.near = entries[entries.length - 1].isIntersecting;
				this.prepare();
			},
			{ rootMargin: '70% 0px' },
		).observe(this.stage);
		new IntersectionObserver(
			(entries) => {
				const entry = entries[entries.length - 1];
				this.seen =
					entry.isIntersecting &&
					(entry.intersectionRatio >= 0.55 || entry.intersectionRect.height >= innerHeight * 0.75);
				if (this.seen) next();
				else {
					this.quiet = false;
					this.interrupt();
					next();
				}
			},
			{ threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
		).observe(this.stage);
		new ResizeObserver(() => {
			if (this.film && this.stage.clientWidth !== this.width) this.rebuild();
		}).observe(this.stage);
		void document.fonts.ready.then(() => {
			if (this.film) this.rebuild();
		});
		// The controls show once a script is here to run them (films.css); without one the still stands alone.
		root.dataset.ready = '';
		this.label();
	}

	get waiting(): boolean {
		return this.seen && !this.quiet && (this.state === 'fresh' || this.state === 'interrupted');
	}

	/** Set the scene before it scrolls into view; leave the plain still behind when it's far away. */
	prepare(): void {
		if (this.near && !reduced.matches) {
			if (this.film) return;
			this.width = this.stage.clientWidth;
			this.film = new Director(this.root, this.stage, this.world, this.length);
			this.scene(this.film);
			this.film.roll().seek(this.time);
		} else if (this.film) {
			this.interrupt();
			this.film.strike();
			this.film = undefined;
		}
	}

	private rebuild(): void {
		const moving = this.state === 'playing';
		if (moving) this.stop('interrupted');
		this.film!.strike();
		this.film = undefined;
		this.prepare();
		if (moving) this.run();
	}

	run(): void {
		if (reduced.matches) return;
		this.near = true;
		this.prepare();
		if (this.time >= this.length) {
			this.time = 0;
			this.film!.seek(0);
		}
		this.state = 'playing';
		this.film!.play();
		cancelAnimationFrame(this.frame);
		this.label();
		this.follow();
	}

	private follow = (): void => {
		const second = Math.floor(this.time / 1000);
		this.time = this.film!.time;
		this.scrub.value = String(Math.round(this.time));
		if (Math.floor(this.time / 1000) !== second) this.say();
		if (this.time < this.length) {
			this.frame = requestAnimationFrame(this.follow);
			return;
		}
		this.stop('done');
		clearTimeout(breath);
		breath = window.setTimeout(next, 450);
	};

	private stop(state: State): void {
		cancelAnimationFrame(this.frame);
		this.film?.pause();
		this.time = this.film?.time ?? this.time;
		this.state = state;
		this.label();
	}

	interrupt(): void {
		if (this.state === 'playing') this.stop('interrupted');
	}

	/** Stop where the visitor asked, without a neighbour taking over beside it. */
	private hold(): void {
		this.stop('held');
		for (const reel of reels) if (reel !== this && reel.seen) reel.quiet = true;
	}

	private toggle(): void {
		if (this.state === 'playing') {
			this.hold();
			return;
		}
		for (const reel of reels) if (reel !== this) reel.interrupt();
		if (!this.seen) this.stage.scrollIntoView({ block: 'center', behavior: 'instant' });
		this.run();
	}

	private drag(time: number): void {
		for (const reel of reels) if (reel !== this) reel.interrupt();
		this.near = true;
		this.prepare();
		this.hold();
		this.film?.seek(time);
		this.time = time;
		if (time >= this.length) this.state = 'done';
		this.label();
	}

	/** Reduce Motion shows the finished still and forgets anything half played. */
	settle(): void {
		if (reduced.matches) {
			if (this.state !== 'fresh') {
				this.stop('done');
				this.time = this.length;
			}
			this.prepare();
		} else {
			this.prepare();
			this.label();
		}
	}

	private say(): void {
		this.scrub.setAttribute(
			'aria-valuetext',
			`${(this.time / 1000).toFixed(1)} of ${(this.length / 1000).toFixed(1)} seconds`,
		);
	}

	private label(): void {
		const { state, time, length } = this;
		this.root.dataset.state = state;
		this.scrub.value = String(Math.round(time));
		this.say();
		this.button.setAttribute(
			'aria-label',
			`${state === 'playing' ? 'Pause' : time >= length ? 'Replay' : 'Play'}: ${this.root.dataset.title}`,
		);
	}
}

document.addEventListener('visibilitychange', () => {
	if (document.hidden) for (const reel of reels) reel.interrupt();
	else next();
});
reduced.addEventListener('change', () => {
	for (const reel of reels) reel.settle();
	next();
});

/** Give a film on the page its scene. */
export function film(name: string, scene: Scene): void {
	const root = document.querySelector<HTMLElement>(`[data-film="${name}"]`);
	if (root) reels.push(new Reel(root, scene));
}
