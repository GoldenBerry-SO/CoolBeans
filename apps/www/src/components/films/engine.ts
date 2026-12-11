// ABOUTME: The film engine: a scene poses elements over time and points one sprung camera at them.
// ABOUTME: Built on the Web Animations API with transform and opacity only, so any moment can be scrubbed.
// The engine and the player come from the Clementine website, where the close-up films were first made,
// by way of the Zurückbleiben website. Both files are as written there, in this repository's formatting.
// biome-ignore-all lint/style/noNonNullAssertion: the scenes name elements their own markup draws, and a missing one should throw

const supportsLinear = CSS.supports('transition-timing-function', 'linear(0, 1)');

/** A damped spring as a CSS easing. `bounce` 0 settles without overshoot; .5 is lively. */
export function spring(bounce = 0.25): string {
	if (!supportsLinear)
		return bounce > 0.1 ? 'cubic-bezier(.3,1.45,.5,1)' : 'cubic-bezier(.2,.8,.2,1)';
	const zeta = Math.max(0.2, 1 - bounce),
		omega = 7.5 / zeta;
	const damped = omega * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
	const points = Array.from({ length: 41 }, (_, i) => {
		const t = i / 40;
		return i === 40
			? 1
			: 1 -
					Math.exp(-zeta * omega * t) *
						(Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t));
	});
	return `linear(${points.map((p) => p.toFixed(4)).join(',')})`;
}

export const ease = {
	glide: 'cubic-bezier(.45,0,.15,1)',
	out: 'cubic-bezier(.16,.84,.3,1)',
	in: 'cubic-bezier(.6,0,.9,.4)',
	step: 'step-end',
	linear: 'linear',
};

/** Zero to one with no jerk at either end. */
export const smooth = (t: number) => {
	const p = Math.min(1, Math.max(0, t));
	return p * p * p * (p * (6 * p - 15) + 10);
};

/** Offsets in scene units, scale, rotation in radians, opacity. Rest is what the stylesheet draws. */
export interface Pose {
	x?: number;
	y?: number;
	s?: number;
	sx?: number;
	sy?: number;
	r?: number;
	o?: number;
}
export interface Spot {
	x: number;
	y: number;
	w: number;
	h: number;
}
/** From `at`, the camera springs towards a frame `w` units wide centred on x, y. `k` is how eagerly. */
export interface Shot {
	at: number;
	x: number | ((t: number) => number);
	y: number | ((t: number) => number);
	w: number;
	k?: number;
}

type Target = string | Element;
type Frame = { at: number; value: string; easing: string };
interface Track {
	pose: Required<Omit<Pose, 'o' | 's'>>;
	move: Frame[];
	fade: Frame[];
}

/** The closest shot is drawn at full size up to this multiple of the wide one, which keeps its type sharp. */
const SHARPEST = 2.2;

export class Director {
	readonly animations: Animation[] = [];
	/** True when the stylesheet chose the phone framing. */
	readonly compact: boolean;
	readonly width: number;
	readonly height: number;
	private readonly unit: number;
	private readonly draw: number;
	private readonly origin: DOMRect;
	private readonly tracks = new Map<Element, Track>();
	private kicks: number[] = [];

	constructor(
		readonly root: HTMLElement,
		readonly stage: HTMLElement,
		readonly world: HTMLElement,
		readonly length: number,
	) {
		const style = getComputedStyle(stage);
		this.width = Number(style.getPropertyValue('--w'));
		this.height = Number(style.getPropertyValue('--h'));
		this.compact = this.width === Number(style.getPropertyValue('--cw'));
		this.draw = SHARPEST;
		this.unit = (stage.clientWidth / this.width) * this.draw;
		world.style.setProperty('--u', `${this.unit}px`);
		this.origin = world.getBoundingClientRect();
	}

	all(name: string): HTMLElement[] {
		return [...this.world.querySelectorAll<HTMLElement>(`[data-f="${name}"]`)];
	}
	el(target: Target): Element {
		const element = typeof target === 'string' ? this.all(target)[0] : target;
		if (!element) throw new Error(`The ${this.root.dataset.film} film has no "${target}".`);
		return element;
	}

	/** Where something sits in the finished scene, in scene units; fx and fy pick a point inside it. */
	spot(target: Target, fx = 0.5, fy = 0.5): Spot {
		const box = this.el(target).getBoundingClientRect();
		return {
			x: (box.left - this.origin.left + box.width * fx) / this.unit,
			y: (box.top - this.origin.top + box.height * fy) / this.unit,
			w: box.width / this.unit,
			h: box.height / this.unit,
		};
	}

	private track(target: Target): Track {
		const element = this.el(target);
		let track = this.tracks.get(element);
		if (!track) {
			track = { pose: { x: 0, y: 0, sx: 1, sy: 1, r: 0 }, move: [], fade: [] };
			this.tracks.set(element, track);
		}
		return track;
	}

	private place(track: Track, { x, y, s, sx, sy, r }: Pose): string {
		const p = track.pose;
		p.x = x ?? p.x;
		p.y = y ?? p.y;
		p.sx = sx ?? s ?? p.sx;
		p.sy = sy ?? s ?? p.sy;
		p.r = r ?? p.r;
		return `translate(${(p.x * this.unit).toFixed(2)}px,${(p.y * this.unit).toFixed(2)}px) rotate(${p.r.toFixed(4)}rad) scale(${p.sx.toFixed(4)},${p.sy.toFixed(4)})`;
	}

	/** How something looks when the film opens. */
	from(target: Target, pose: Pose): this {
		const track = this.track(target),
			{ o, ...move } = pose;
		if (Object.keys(move).length)
			track.move = [{ at: 0, value: this.place(track, move), easing: ease.linear }];
		if (o !== undefined) track.fade = [{ at: 0, value: String(o), easing: ease.linear }];
		return this;
	}

	/** Hold until `at`, then reach `pose` over `time` milliseconds. */
	to(target: Target, at: number, time: number, pose: Pose, easing: string = ease.out): this {
		const track = this.track(target),
			{ o, ...move } = pose;
		const push = (frames: Frame[], rest: string, value: string, curve: string) => {
			const last = frames[frames.length - 1] ?? { at: 0, value: rest, easing: ease.linear };
			if (!frames.length) frames.push(last);
			const start = Math.max(at, last.at);
			if (start > last.at) frames.push({ at: start, value: last.value, easing: ease.linear });
			frames.push({ at: Math.max(start, at + time), value, easing: curve });
		};
		if (Object.keys(move).length) {
			const rest = this.place(track, {});
			push(track.move, rest, this.place(track, move), easing);
		}
		// A spring would overshoot past opaque, so fades never bounce.
		if (o !== undefined)
			push(track.fade, '1', String(o), easing.startsWith('linear(') ? ease.out : easing);
		return this;
	}

	/** Follow poses worked out in advance, for physics a single easing cannot describe. */
	path(target: Target, poses: [at: number, pose: Pose][]): this {
		const track = this.track(target),
			last = track.move[track.move.length - 1];
		// Hold whatever came before until the path begins.
		if (last) track.move.push({ at: poses[0][0], value: last.value, easing: ease.linear });
		else track.move.push({ at: 0, value: this.place(track, poses[0][1]), easing: ease.linear });
		for (const [at, pose] of poses)
			track.move.push({ at, value: this.place(track, pose), easing: ease.linear });
		return this;
	}

	/** Arrive at `at` and stay for the finished scene. */
	show(
		target: Target,
		at: number,
		from: Pose = { y: 10, s: 0.97 },
		time = 480,
		easing = spring(0.18),
	): this {
		this.from(target, { ...from, o: 0 });
		this.to(target, at, Math.min(170, time), { o: 1 });
		return this.to(target, at, time, { x: 0, y: 0, s: 1, r: 0 }, easing);
	}

	/** A prop that is only there between two moments. The stylesheet keeps it invisible. */
	during(target: Target, at: number, until: number, time = 120): this {
		this.from(target, { o: at <= 0 ? 1 : 0 });
		if (at > 0) this.to(target, at, time, { o: 1 });
		return this.to(target, until, time, { o: 0 });
	}

	/** A physical press: down fast, back on a spring. */
	press(target: Target, at: number, depth = 0.93): this {
		return this.to(target, at, 70, { s: depth }).to(target, at + 80, 340, { s: 1 }, spring(0.45));
	}

	/** Type a line, one character at a time, behind a cover the colour of its field. Returns when it ends. */
	type(target: Target, at: number, time: number, keepCaret = 0): number {
		const line = this.el(target),
			text = line.querySelector('[data-text]')!.firstChild!;
		const cover = line.querySelector('[data-cover]')!,
			caret = line.querySelector('[data-caret]')!;
		const left = line.getBoundingClientRect().left,
			count = text.textContent!.length,
			range = document.createRange();
		const stops = Array.from({ length: count }, (_, i) => {
			range.setStart(text, i);
			range.setEnd(text, i + 1);
			// People type in bursts: a little uneven, with a breath after each word.
			return {
				x: (range.getBoundingClientRect().right - left) / this.unit,
				beat: text.textContent![i] === ' ' ? 1.7 : 0.75 + ((i * 7) % 5) / 8,
			};
		});
		const total = stops.reduce((sum, stop) => sum + stop.beat, 0);
		let clock = at;
		for (const mark of [cover, caret])
			this.from(mark, { x: 0, o: mark === cover || at < 1 ? 1 : 0 });
		if (at >= 1) this.to(caret, Math.max(0, at - 260), 1, { o: 1 }, ease.step);
		for (const { x, beat } of stops) {
			const step = (beat / total) * time;
			for (const mark of [cover, caret]) this.to(mark, clock, step, { x }, ease.step);
			clock += step;
		}
		this.to(cover, clock, 1, { o: 0 }, ease.step).to(
			caret,
			clock + keepCaret,
			1,
			{ o: 0 },
			ease.step,
		);
		return clock;
	}

	/** The pointer travels in an arc: across on one curve, down on another. */
	point(at: number, time: number, to: { x: number; y: number }): this {
		const track = this.track('pointer');
		if (!track.move.length)
			this.from('pointer', { x: to.x, o: 0 }).from('pointer-tip', { y: to.y });
		else
			this.to('pointer', at, time, { x: to.x }, ease.glide).to(
				'pointer-tip',
				at,
				time,
				{ y: to.y },
				'cubic-bezier(.3,.1,.25,1)',
			);
		return this;
	}
	/** Bring the pointer in from `start`, on its way to `end`. */
	enter(
		at: number,
		time: number,
		start: { x: number; y: number },
		end: { x: number; y: number },
	): this {
		return this.point(0, 0, start).to('pointer', at, 120, { o: 1 }).point(at, time, end);
	}
	leave(at: number): this {
		return this.to('pointer', at, 200, { o: 0 });
	}

	/** One click: the pointer dips, a ring spreads, the control gives and the camera feels it. */
	click(at: number, target?: Target): this {
		this.to('pointer-tip', at, 70, { s: 0.84 }).to(
			'pointer-tip',
			at + 80,
			260,
			{ s: 1 },
			spring(0.35),
		);
		if (!this.track('ring').fade.length) this.from('ring', { o: 0, s: 0.3 });
		this.to('ring', at, 1, { o: 0.9, s: 0.4 }, ease.step).to('ring', at + 20, 340, {
			o: 0,
			s: 1.5,
		});
		if (target) this.press(target, at);
		this.kicks.push(at + 30);
		return this;
	}

	/** Spring from shot to shot and finish exactly on the stylesheet's still. */
	shoot(shots: Shot[]): this {
		const { width, height, length, unit, draw } = this,
			aspect = height / width;
		const value = (n: Shot['x'], t: number) => (typeof n === 'function' ? n(t) : n);
		const opening = shots[0],
			cam = {
				x: value(opening.x, 0),
				y: value(opening.y, 0),
				z: Math.log(opening.w),
				vx: 0,
				vy: 0,
				vz: 0,
			};
		const frames: [number, string][] = [],
			step = 4,
			dt = step / 1000;
		let index = 1;
		for (let t = 0; t <= length; t += step) {
			if (t % 16 === 0 || t + step > length) {
				const land = smooth((t - length + 500) / 500);
				const x = cam.x + (width / 2 - cam.x) * land,
					y = cam.y + (height / 2 - cam.y) * land,
					w = Math.exp(cam.z + (Math.log(width) - cam.z) * land);
				const scale = width / w,
					size = scale / draw;
				// The frame's top left corner, in pixels on the drawn world.
				frames.push([
					t,
					`translate(${(-(x - w / 2) * unit * size).toFixed(2)}px,${(-(y - (w * aspect) / 2) * unit * size).toFixed(2)}px) scale(${size.toFixed(5)})`,
				]);
			}
			while (shots[index + 1] && t >= shots[index + 1].at) index++;
			const goal = shots[index] && t >= shots[index].at ? shots[index] : opening;
			const k = goal.k ?? 34,
				drag = 2 * Math.sqrt(k) * 0.95;
			if (this.kicks.some((kick) => t >= kick && t < kick + step)) cam.vz -= 0.16;
			cam.vx += ((value(goal.x, t) - cam.x) * k - cam.vx * drag) * dt;
			cam.x += cam.vx * dt;
			cam.vy += ((value(goal.y, t) - cam.y) * k - cam.vy * drag) * dt;
			cam.y += cam.vy * dt;
			cam.vz += ((Math.log(goal.w) - cam.z) * k - cam.vz * drag) * dt;
			cam.z += cam.vz * dt;
		}
		this.animate(
			this.world,
			'transform',
			frames.map(([at, frame]) => ({ at, value: frame, easing: ease.linear })),
		);
		return this;
	}

	private animate(element: Element, property: 'transform' | 'opacity', frames: Frame[]): void {
		const last = frames[frames.length - 1];
		const keyframes: Keyframe[] = frames.map((frame, i) => ({
			[property]: frame.value,
			offset: Math.min(1, frame.at / this.length),
			easing: frames[i + 1]?.easing ?? ease.linear,
		}));
		if (last.at < this.length) keyframes.push({ [property]: last.value, offset: 1 });
		const animation = element.animate(keyframes, { duration: this.length, fill: 'both' });
		animation.pause();
		this.animations.push(animation);
	}

	/** Turn every pose into paused animations that share one clock. */
	roll(): this {
		for (const [element, { move, fade }] of this.tracks) {
			if (move.length) this.animate(element, 'transform', move);
			if (fade.length) this.animate(element, 'opacity', fade);
		}
		return this;
	}

	get time(): number {
		return Number(this.animations[0]?.currentTime ?? 0);
	}
	seek(time: number): void {
		const moment = Math.min(this.length, Math.max(0, time));
		for (const animation of this.animations) animation.currentTime = moment;
	}
	play(): void {
		for (const animation of this.animations) animation.play();
	}
	pause(): void {
		const { time } = this;
		for (const animation of this.animations) animation.pause();
		this.seek(time);
	}
	/** Back to the finished still the stylesheet draws. */
	strike(): void {
		for (const animation of this.animations) animation.cancel();
		this.world.style.removeProperty('--u');
	}
}
