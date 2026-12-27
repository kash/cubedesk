import type {OverlayClientEvents, OverlayServerEvents, OverlayState} from '@/shared/overlay';
import {loadTimerFont, TIMER_FONT_FAMILIES} from '@/util/fonts/timer_font';
import {getTimeString} from '@/util/time';
import {io, Socket} from 'socket.io-client';

const output = document.querySelector('output')!;
const viewer = location.hash.slice(1);
let activeSource: string | null = null;
let frame = 0;

function display(text: string) {
	if (output.textContent === text) return;
	if (text && output.textContent?.length !== text.length) {
		output.style.fontSize = `min(${Math.min(19, 118 / text.length)}vw, 68vh)`;
	}
	output.textContent = text;
}

function render(state: OverlayState | null) {
	cancelAnimationFrame(frame);
	if (!state) {
		display('');
		return;
	}

	const {startedAt, decimals, font, color, shadow} = state;
	if (TIMER_FONT_FAMILIES.includes(font)) {
		loadTimerFont(font);
		output.style.fontFamily = font + ', monospace';
	}
	output.style.color = color;
	output.style.textShadow = shadow ? '0 0.04em 0.12em #000c, 0 0 0.04em #0009' : 'none';
	if (startedAt === null) {
		display(state.display);
		return;
	}

	const tick = () => {
		display(getTimeString(Math.max(0, Date.now() - startedAt) / 1000, decimals));
		frame = requestAnimationFrame(tick);
	};
	tick();
}

if (/^[a-f0-9]{64}$/.test(viewer)) {
	const socket: Socket<OverlayServerEvents, OverlayClientEvents> = io('/overlay', {
		auth: {viewer},
	});
	socket.on('timerState', (source, state) => {
		if (!state && source !== activeSource) return;
		activeSource = state ? source : null;
		render(state);
	});
	socket.on('disconnect', () => render(null));
}
