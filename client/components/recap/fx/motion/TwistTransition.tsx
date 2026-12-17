import {cn} from '@/util/cn';
import React, {createRef, ReactNode} from 'react';

export type TwistDirection = 'next' | 'prev';
export type TwistAxis = 'rows' | 'columns' | 'auto';

export interface TwistTransitionProps {
	stageKey: string | number;
	direction: TwistDirection;
	axis?: TwistAxis;
	className?: string;
	children: ReactNode;
}

interface Snapshot {
	clone: HTMLElement;
	width: number;
	height: number;
	pose: Keyframe | null;
}

const SETTLE = 'cubic-bezier(0.16, 1, 0.3, 1)';

function copyCanvases(from: HTMLElement, to: HTMLElement) {
	const sources = from.querySelectorAll('canvas');
	const targets = to.querySelectorAll('canvas');
	sources.forEach((source, index) => {
		const target = targets[index];
		if (!target || !source.width || !source.height) {
			return;
		}
		try {
			target.getContext('2d')?.drawImage(source, 0, 0);
		} catch {
			return;
		}
	});
}

function freeze(source: HTMLElement) {
	const clone = source.cloneNode(true) as HTMLElement;
	copyCanvases(source, clone);
	clone.classList.add('recap-fx-twist-frozen');
	clone.setAttribute('aria-hidden', 'true');
	clone.setAttribute('inert', '');
	return clone;
}

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default class TwistTransition extends React.Component<TwistTransitionProps> {
	private layer = createRef<HTMLDivElement>();
	private host = createRef<HTMLDivElement>();
	private enter: Animation | null = null;
	private timer = 0;
	private count = 0;

	getSnapshotBeforeUpdate(previous: TwistTransitionProps): Snapshot | null {
		const layer = this.layer.current;
		if (previous.stageKey === this.props.stageKey || !layer || prefersReducedMotion()) {
			return null;
		}
		let pose: Keyframe | null = null;
		if (this.enter && this.enter.playState !== 'finished' && this.enter.playState !== 'idle') {
			const style = getComputedStyle(layer);
			pose = {transform: style.transform, opacity: style.opacity, filter: style.filter};
		}
		return {clone: freeze(layer), width: layer.offsetWidth, height: layer.offsetHeight, pose};
	}

	componentDidUpdate(
		_previous: TwistTransitionProps,
		_state: unknown,
		snapshot: Snapshot | null,
	) {
		if (snapshot) {
			this.run(snapshot);
		}
	}

	componentWillUnmount() {
		this.clear();
	}

	private clear() {
		window.clearTimeout(this.timer);
		this.enter?.cancel();
		this.enter = null;
		this.host.current?.replaceChildren();
	}

	private slice(snapshot: Snapshot, columns: number, rows: number) {
		const {clone, width, height} = snapshot;
		const pieces: HTMLElement[] = [];
		const w = width / columns;
		const h = height / rows;
		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++) {
				const element = document.createElement('div');
				element.className = 'recap-fx-twist-piece';
				element.style.cssText = `left:${column * w}px;top:${row * h}px;width:${w}px;height:${h}px`;
				const inner = document.createElement('div');
				inner.className = 'recap-fx-twist-inner';
				inner.style.cssText = `left:${-column * w}px;top:${-row * h}px;width:${width}px;height:${height}px`;
				const copy = pieces.length ? (clone.cloneNode(true) as HTMLElement) : clone;
				if (pieces.length) {
					copyCanvases(clone, copy);
				}
				inner.append(copy);
				element.append(inner);
				pieces.push(element);
			}
		}
		return pieces;
	}

	private run(snapshot: Snapshot) {
		const ghost = this.host.current;
		const layer = this.layer.current;
		this.clear();
		if (!ghost || !layer) {
			return;
		}
		const {width, height, pose} = snapshot;
		const sign = this.props.direction === 'next' ? 1 : -1;
		const axis = this.props.axis ?? 'auto';
		this.count += 1;
		const depth = width / 2;
		const turn = (degrees: number, dip = 0) =>
			`translateZ(${-depth - dip}px) rotateY(${degrees}deg) translateZ(${depth}px)`;
		let total = 0;
		const exit = (
			element: HTMLElement,
			keyframes: Keyframe[],
			options: KeyframeAnimationOptions,
		) => {
			element.animate(keyframes, {fill: 'both', ...options});
			total = Math.max(total, Number(options.duration ?? 0) + Number(options.delay ?? 0));
		};
		const arrive = (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
			this.enter = layer.animate(keyframes, {fill: 'backwards', ...options});
			total = Math.max(total, Number(options.duration ?? 0) + Number(options.delay ?? 0));
		};

		if (pose) {
			snapshot.clone.classList.add('recap-fx-twist-whole');
			ghost.append(snapshot.clone);
			exit(
				snapshot.clone,
				[
					pose,
					{transform: `${turn(-70 * sign, 80)} scale(0.9)`, opacity: 0, filter: 'none'},
				],
				{duration: 260, easing: 'cubic-bezier(0.3, 0, 0.6, 1)'},
			);
			arrive(
				[
					{transform: turn(60 * sign, 120), opacity: 0},
					{transform: turn(0), opacity: 1},
				],
				{duration: 520, easing: SETTLE, delay: 40},
			);
		} else {
			const upright = axis === 'columns' || (axis === 'auto' && this.count % 2 === 0);
			const span = upright ? height / 2 : width / 2;
			const spin = upright ? -sign : sign;
			const roll = (degrees: number, dip = 0) =>
				`translateZ(${-span - dip}px) rotate${upright ? 'X' : 'Y'}(${degrees}deg) translateZ(${span}px)`;
			const pieces = upright ? this.slice(snapshot, 3, 1) : this.slice(snapshot, 1, 3);
			layer.style.setProperty('--recap-fx-twist', '280ms');
			pieces.forEach((piece, index) => {
				const rotor = document.createElement('div');
				rotor.className = 'recap-fx-twist-rotor';
				rotor.style.cssText = piece.style.cssText;
				piece.style.cssText = 'inset:0';
				const side = document.createElement('div');
				side.className = 'recap-fx-twist-side';
				side.style.transform = roll(90 * spin);
				for (const face of [piece, side]) {
					const stickers = document.createElement('div');
					stickers.className = 'recap-fx-twist-stickers';
					stickers.toggleAttribute('data-upright', upright);
					stickers.append(
						document.createElement('i'),
						document.createElement('i'),
						document.createElement('i'),
					);
					face.append(stickers);
				}
				rotor.append(piece, side);
				ghost.append(rotor);
				const delay = (sign > 0 ? index : 2 - index) * 80;
				const dip = span * 0.2;
				exit(
					rotor,
					[
						{transform: roll(0), easing: 'cubic-bezier(0.55, 0, 0.25, 1)'},
						{
							transform: roll(-50 * spin, dip),
							offset: 0.42,
							easing: 'cubic-bezier(0.3, 0.6, 0.3, 1)',
						},
						{
							transform: roll(-96 * spin, dip * 0.2),
							offset: 0.74,
							easing: 'ease-in-out',
						},
						{transform: roll(-88.5 * spin), offset: 0.88, easing: 'ease-in-out'},
						{transform: roll(-90 * spin)},
					],
					{duration: 640, delay},
				);
				exit(
					piece,
					[
						{opacity: 1},
						{opacity: 1, offset: 0.3},
						{opacity: 0, offset: 0.62},
						{opacity: 0},
					],
					{
						duration: 640,
						delay,
					},
				);
				exit(
					piece.lastElementChild as HTMLElement,
					[{opacity: 0}, {opacity: 1, offset: 0.25}, {opacity: 1}],
					{duration: 640, delay},
				);
				exit(
					side,
					[
						{opacity: 0},
						{opacity: 1, offset: 0.18},
						{opacity: 1, offset: 0.66},
						{opacity: 0},
					],
					{
						duration: 880,
						delay,
					},
				);
			});
			arrive(
				[
					{
						transform: upright
							? `translate3d(0, ${-36 * sign}px, -90px)`
							: `translate3d(${46 * sign}px, 0, -90px)`,
						opacity: 0,
					},
					{transform: 'translate3d(0, 0, 0)', opacity: 1},
				],
				{duration: 620, delay: 240, easing: SETTLE},
			);
		}

		ghost.style.zIndex = sign > 0 ? '1' : '-1';
		this.timer = window.setTimeout(() => ghost.replaceChildren(), total + 40);
	}

	render() {
		const {stageKey, direction, className, children} = this.props;
		return (
			<div className={cn('recap-fx-twist', className)} data-direction={direction}>
				<div key={stageKey} ref={this.layer} className="recap-fx-twist-layer">
					{children}
				</div>
				<div ref={this.host} className="recap-fx-twist-ghost" aria-hidden="true" />
			</div>
		);
	}
}
